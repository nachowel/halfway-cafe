import "server-only";

import { resolvePublicImage } from "../public-images.server";

/** Existing site photos by category. Uploaded TV media will replace this list. */
const PHOTOS: Record<string, string[]> = {
  breakfast: [
    "set breakfast/Bigbreakfast.png",
    "set breakfast/Turkishbreakfast.png",
    "set breakfast/Buildersbreakfast.png",
    "set breakfast/set7.png",
  ],
  omelettes: [
    "omelettes/spanishomelette.png",
    "omelettes/cheesemushroom.png",
    "omelettes/hamcheeseomelette.png",
  ],
  "pancakes-eggs": ["pancakes/EggsBenedict.png", "pancakes/pancake1.png", "pancakes/eggsroyale.png"],
  sandwiches: ["sandwiches/blt.png", "sandwiches/breakfast.png", "sandwiches/hamcheese.png"],
  burgers: ["burgers/doublebrunch.png", "burgers/halfpounder.png", "burgers/chicken.png"],
  "jacket-potatoes": ["Jackets/cheesebeans.png", "Jackets/chilliconcarne.png", "Jackets/prawn.png"],
  lunch: ["lunch/roastlamb.png", "lunch/lasagne.png", "lunch/scampi.png"],
  panini: ["paninis/hampanini.png", "paninis/cheese.png"],
  "sides-extras": ["extras/chips.png", "extras/bacon.png"],
  drinks: ["drinks/cappucino.png", "drinks/tea.png"],
  "kids-menu": ["kids/nuggets.png", "kids/burger.png", "kids/fishfingers.png"],
};

export function getTvPhotos(): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(PHOTOS).map(([slug, paths]) => [
      slug,
      paths.flatMap((path) => resolvePublicImage(path, "content")?.src ?? []),
    ]),
  );
}
