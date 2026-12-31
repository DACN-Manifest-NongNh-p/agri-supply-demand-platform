import { AvatarFallback, AvatarImage, Avatar as Frame } from "@/components/ui/avatar";
import { initials } from "./profileStore";

/** Round photo, or the person's initials when there is no photo. */
export function Avatar({ name, photo, size = 32 }: { name: string; photo: string | null; size?: number }) {
  return (
    <Frame style={{ width: size, height: size }} aria-hidden="true">
      {photo && <AvatarImage src={photo} alt="" className="object-cover" />}
      <AvatarFallback className="bg-secondary font-semibold text-secondary-foreground" style={{ fontSize: Math.round(size * 0.4) }}>
        {initials(name)}
      </AvatarFallback>
    </Frame>
  );
}
