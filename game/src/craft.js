// Emberfall Isle — crafting and building.
// The build menu (keys 1-4), the ghost preview, and placing a chosen recipe.
// The actual spend-and-place rules live in entities.js; this file is the
// player's side of building: selection, preview, and afford checks.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;

  function recipeList() {
    return CFG.recipes;
  }

  function recipeByKey(key) {
    for (var i = 0; i < CFG.recipes.length; i++) {
      if (CFG.recipes[i].key === key) return CFG.recipes[i];
    }
    return null;
  }

  // Toggle a recipe: pressing its key again puts the hammer away.
  function selectRecipe(state, recipeId) {
    if (state.selectedRecipe === recipeId) {
      state.selectedRecipe = null;
    } else {
      state.selectedRecipe = recipeId;
      var recipe = EF.game.recipeById(recipeId);
      if (recipe) {
        EF.game.toast(state, recipe.name + '：' + recipe.desc +
          '（' + recipe.wood + ' 木' + (recipe.stone ? ' + ' + recipe.stone + ' 石' : '') + '）');
      }
    }
  }

  function selectByKey(state, key) {
    var recipe = recipeByKey(key);
    if (recipe) selectRecipe(state, recipe.id);
  }

  // Can the player afford this recipe right now?
  function affordable(state, recipe) {
    return state.inv.wood >= recipe.wood && state.inv.stone >= recipe.stone;
  }

  // Ghost preview at a world point: ok to build, and why not.
  function ghostInfo(state, x, y) {
    var recipe = state.selectedRecipe ? EF.game.recipeById(state.selectedRecipe) : null;
    if (!recipe) return null;
    var reason = EF.game.canPlace(state, recipe, x, y);
    if (!reason && !affordable(state, recipe)) {
      reason = '材料不够：需要 ' + recipe.wood + ' 木' +
        (recipe.stone ? ' + ' + recipe.stone + ' 石' : '');
    }
    return { recipe: recipe, ok: !reason, reason: reason || '' };
  }

  // Click with a recipe selected: try to build there.
  function tryPlaceAt(state, x, y) {
    if (!state.selectedRecipe) return false;
    var placed = EF.game.placeBuilding(state, state.selectedRecipe, x, y);
    if (placed) state.selectedRecipe = null;
    return placed;
  }

  // What the build bar shows: each recipe, its cost, and whether it is
  // selected and affordable.
  function buildBar(state) {
    var out = [];
    for (var i = 0; i < CFG.recipes.length; i++) {
      var r = CFG.recipes[i];
      out.push({
        key: r.key,
        id: r.id,
        name: r.name,
        wood: r.wood,
        stone: r.stone,
        selected: state.selectedRecipe === r.id,
        affordable: affordable(state, r)
      });
    }
    return out;
  }

  EF.craft = {
    recipeList: recipeList,
    recipeByKey: recipeByKey,
    selectRecipe: selectRecipe,
    selectByKey: selectByKey,
    affordable: affordable,
    ghostInfo: ghostInfo,
    tryPlaceAt: tryPlaceAt,
    buildBar: buildBar
  };
})();
