/** Demo "What can I make?" ideas (?demo=1). Made-up recipes on example.com, built from the demo kitchen. */
import type { Idea, IdeaRun } from "@shared/types";

const T = Date.UTC(2026, 10, 28, 14, 4);
const idea = (slug: string, title: string, minutes: number, ingredients: string[], extra: Partial<Idea> = {}): Idea => ({
  id: `my-demo-${slug}`, title, url: `https://example.com/recipes/${slug}`, site: "Demo Kitchen",
  ingredients, totalMinutes: minutes, servings: 4, yield: "4 servings", foundAt: T, updatedAt: T, ...extra,
});

export const seedIdeas: Idea[] = [
  idea("cheesy-beef-macaroni", "One-Pot Cheesy Beef Macaroni", 30, [
    "1 pound ground beef", "1 yellow onion, diced", "2 cloves garlic, minced", "1 (14.5-ounce) can diced tomatoes",
    "2 cups chicken broth", "2 cups elbow macaroni", "1 1/2 cups shredded cheddar", "1 teaspoon chili powder", "Salt and pepper",
  ], { kidFriendly: true, note: "Mild, cheesy, one pot" }),
  idea("chicken-fried-rice", "Chicken Fried Rice with Peas and Corn", 25, [
    "1 pound boneless skinless chicken thighs, diced", "3 cups cooked white rice", "1 cup frozen peas", "1/2 cup frozen corn",
    "2 eggs", "3 scallions, sliced", "3 tablespoons soy sauce", "1 teaspoon toasted sesame oil", "2 tablespoons vegetable oil",
  ], { kidFriendly: true, note: "Familiar and mild" }),
  idea("black-bean-quesadillas", "Black Bean and Cheddar Quesadillas", 15, [
    "4 flour tortillas", "1 (15-ounce) can black beans, drained", "1 1/2 cups shredded cheddar", "1/2 cup salsa",
    "1 teaspoon ground cumin", "1 tablespoon butter",
  ], { kidFriendly: true, note: "Cut into triangles for little hands" }),
  idea("sausage-penne", "Italian Sausage Penne with Crushed Tomatoes", 35, [
    "1 pound Italian sausage", "1 yellow onion, chopped", "3 cloves garlic, minced", "1 (28-ounce) can crushed tomatoes",
    "1 pound penne", "1/2 cup grated parmesan", "1 teaspoon Italian seasoning", "Pinch of red pepper flakes (optional)",
  ]),
  idea("beef-chili", "Weeknight Beef and Bean Chili", 45, [
    "1 pound ground beef", "1 yellow onion, diced", "1 bell pepper, diced", "2 tablespoons chili powder", "1 teaspoon ground cumin",
    "1 (15-ounce) can kidney beans", "1 (15-ounce) can black beans", "1 (28-ounce) can crushed tomatoes", "1 cup beef or chicken broth",
    "Shredded cheddar, for serving",
  ], { note: "Freezes well" }),
  idea("potato-soup", "Creamy Potato Soup", 40, [
    "4 russet potatoes, peeled and diced", "1 yellow onion, diced", "2 carrots, diced", "2 celery stalks, diced",
    "4 cups chicken broth", "1 cup milk", "3 tablespoons butter", "2 tablespoons flour", "1 cup shredded cheddar", "Chopped scallions, for garnish",
  ], { kidFriendly: true }),
  idea("peanut-noodles", "Sesame Peanut Noodles", 20, [
    "12 ounces spaghetti", "1/3 cup peanut butter", "3 tablespoons soy sauce", "1 tablespoon toasted sesame oil",
    "1 tablespoon light brown sugar", "2 cloves garlic, grated", "2 carrots, shredded", "3 scallions, sliced",
  ], { kidFriendly: true, note: "Skip the scallions for the kids" }),
];

export const seedIdeaRun: IdeaRun = { at: T, added: seedIdeas.length, updatedAt: T };
