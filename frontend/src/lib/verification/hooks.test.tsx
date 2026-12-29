// @vitest-environment happy-dom
// The loading and draft hooks behind the verification, plan and lot pages.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDraft } from "@/components/verification/papers";
import { useResource } from "./api";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

/** Lets pending promises settle inside act. */
const settle = () => act(async () => {});

type Resource<T> = ReturnType<typeof useResource<T>>;

function Probe<T>({ load, deps, onRender }: { load: () => Promise<T>; deps?: unknown[]; onRender: (value: Resource<T>) => void }) {
  onRender(useResource(load, deps));
  return null;
}

describe("useResource", () => {
  it("loads once, then shows the data", async () => {
    const load = vi.fn(() => Promise.resolve("profile"));
    let seen!: Resource<string>;
    act(() => root.render(<Probe load={load} onRender={(value) => (seen = value)} />));
    expect(seen.loading).toBe(true);
    expect(seen.data).toBeNull();

    await settle();
    expect(seen).toMatchObject({ loading: false, data: "profile", error: null });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps the server's message when the load fails", async () => {
    let seen!: Resource<string>;
    act(() => root.render(<Probe<string> load={() => Promise.reject(new Error("API not reachable"))} onRender={(value) => (seen = value)} />));
    await settle();
    expect(seen.loading).toBe(false);
    expect(seen.error?.message).toBe("API not reachable");
  });

  it("loads again when a dependency changes, keeping the previous data meanwhile", async () => {
    const load = vi.fn((id: string) => Promise.resolve(`lot ${id}`));
    let seen!: Resource<string>;
    const show = (id: string) => root.render(<Probe load={() => load(id)} deps={[id]} onRender={(value) => (seen = value)} />);
    act(() => show("A"));
    await settle();
    expect(seen.data).toBe("lot A");

    // A re-render with the same dependency does not load again.
    act(() => show("A"));
    await settle();
    expect(load).toHaveBeenCalledTimes(1);

    act(() => show("B"));
    expect(seen).toMatchObject({ loading: true, data: "lot A" });
    await settle();
    expect(seen).toMatchObject({ loading: false, data: "lot B" });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("ignores an answer for a dependency that is no longer shown", async () => {
    const answers: Record<string, (value: string) => void> = {};
    let seen!: Resource<string>;
    const show = (id: string) =>
      root.render(<Probe load={() => new Promise<string>((resolve) => (answers[id] = resolve))} deps={[id]} onRender={(value) => (seen = value)} />);
    act(() => show("A"));
    act(() => show("B"));
    await act(async () => answers.B("lot B"));
    await act(async () => answers.A("lot A"));
    expect(seen.data).toBe("lot B");
  });

  it("reloads with the latest loader and replaces with what an action returned", async () => {
    let version = 1;
    let seen!: Resource<number>;
    act(() => root.render(<Probe load={() => Promise.resolve(version)} onRender={(value) => (seen = value)} />));
    await settle();
    expect(seen.data).toBe(1);

    version = 2;
    act(() => root.render(<Probe load={() => Promise.resolve(version)} onRender={(value) => (seen = value)} />));
    await act(async () => seen.reload());
    expect(seen).toMatchObject({ data: 2, loading: false });

    act(() => seen.replace(5));
    expect(seen.data).toBe(5);
    act(() => seen.replace((current) => (current ?? 0) + 1));
    expect(seen.data).toBe(6);
  });
});

describe("useDraft", () => {
  function Form({ saved, onRender }: { saved: { name: string }; onRender: (draft: { name: string }, edit: (name: string) => void) => void }) {
    const [draft, setDraft] = useDraft(saved);
    onRender(draft, (name) => setDraft({ name }));
    return null;
  }

  it("keeps the user's edits until the saved value changes, then starts again from it", () => {
    let draft!: { name: string };
    let edit!: (name: string) => void;
    const first = { name: "Hoa Phat" };
    const render = (saved: { name: string }) =>
      root.render(
        <Form
          saved={saved}
          onRender={(value, change) => {
            draft = value;
            edit = change;
          }}
        />,
      );
    act(() => render(first));
    act(() => edit("Hoa Phat Coop"));
    expect(draft.name).toBe("Hoa Phat Coop");

    // Same saved value: the edit stays.
    act(() => render(first));
    expect(draft.name).toBe("Hoa Phat Coop");

    // The server answered with a new value: the draft follows it.
    act(() => render({ name: "Hoa Phat Cooperative" }));
    expect(draft.name).toBe("Hoa Phat Cooperative");
  });

  it("can follow a version key instead of the value itself", () => {
    function Keyed({ version, onRender }: { version: string; onRender: (draft: string, edit: (next: string) => void) => void }) {
      const [saved] = useState("typed");
      const [draft, setDraft] = useDraft(saved, version);
      onRender(draft, setDraft);
      return null;
    }
    let draft!: string;
    let edit!: (next: string) => void;
    const render = (version: string) =>
      root.render(
        <Keyed
          version={version}
          onRender={(value, change) => {
            draft = value;
            edit = change;
          }}
        />,
      );
    act(() => render("v1"));
    act(() => edit("changed"));
    act(() => render("v1"));
    expect(draft).toBe("changed");
    act(() => render("v2"));
    expect(draft).toBe("typed");
  });
});
