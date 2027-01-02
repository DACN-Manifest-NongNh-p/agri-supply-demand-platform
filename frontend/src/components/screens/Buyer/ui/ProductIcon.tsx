// The product's fruit on a pale tint, so lists read at a glance instead of as text.
import { CropArt } from "@/components/farmora/crop-art";
import { cropOf, cropTint } from "@/lib/crops";

export function ProductIcon({ crop, size = 40 }: { crop: string; size?: number }) {
  const art = cropOf(crop);
  return (
    <span className="grid shrink-0 place-items-center rounded-md" style={{ ...cropTint(art, 14), width: size, height: size }} aria-hidden="true">
      <CropArt crop={art} className="size-3/4" />
    </span>
  );
}
