import { AvatarFallback, AvatarImage, Avatar as Frame } from "@/components/ui/avatar";
import { initials } from "@/lib/format";
import { useProtectedImage } from "@/lib/supply/api";

/** Round photo, or the person's initials when there is no photo. A photo from the server is fetched with the sign-in. */
export function Avatar({ name, photo, size = 32 }: { name: string; photo: string | null; size?: number }) {
  const local = photo?.startsWith("/api/") ? photo.slice(1) : null;
  const fetched = useProtectedImage(local);
  const src = local ? fetched : photo;
  return (
    <Frame style={{ width: size, height: size }} aria-hidden="true">
      {src && <AvatarImage src={src} alt="" className="object-cover" />}
      <AvatarFallback className="bg-secondary font-semibold text-secondary-foreground" style={{ fontSize: Math.round(size * 0.4) }}>
        {initials(name)}
      </AvatarFallback>
    </Frame>
  );
}
