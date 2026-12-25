/**
 * Puts back a correction React made and our version of Next does not carry.
 *
 * When a page arrives in pieces — any page, on a slow phone connection — React
 * starts to wake it up before the last piece is here, stops at the part that is
 * missing, and starts that part again once it arrives. The React inside Next 15
 * starts it again one step too far on: it compares each thing with the one inside
 * it, decides the page is wrong (error #418), throws the whole page away and
 * draws it again. Measured on yavaya.lat on 25 December 2026: 6 to 12 of every 20
 * visits at 400 kbit/s, 2 to 5 of every 20 at 1.5 Mbit/s.
 *
 * React corrected it in January 2026 (github.com/facebook/react/pull/35494, MIT);
 * Next has it from version 16 on, and 15.5.31, the last of ours, still does not. The
 * lines below are the ones Next 16.5.3 ships, unchanged. next.config.ts passes only
 * React's own file through here; nothing in node_modules is written.
 *
 * If the place is not found the build stops, on purpose: a correction that quietly
 * stopped being there is worse than none. If React already carries it, the file goes
 * through untouched and this loader can be deleted.
 */
const START = 'case 5:\n      resetHooksOnUnwind(next);\n    default:';
const CORRECTED = 'resetHooksOnUnwind(next);\n      var fiber = next;\n      fiber === hydrationParentFiber &&';
/** What the lines below lean on; all of it is in React's own file. */
const NEEDS = ['function popToNextHostParent(fiber)', 'hydrationParentFiber = null', 'nextHydratableInstance', 'isHydrating'];

module.exports = function reactReplay(source) {
  if (source.includes(CORRECTED)) return source;
  if (source.split(START).length !== 2 || NEEDS.some((one) => !source.includes(one))) {
    throw new Error('React changed where a page is woken up again: see scripts/react-replay-loader.cjs');
  }
  return source.replace(START, `case 5:
      resetHooksOnUnwind(next);
      var fiber = next;
      fiber === hydrationParentFiber &&
        (isHydrating
          ? (popToNextHostParent(fiber),
            5 === fiber.tag &&
              null != fiber.stateNode &&
              (nextHydratableInstance = fiber.stateNode))
          : (popToNextHostParent(fiber), (isHydrating = !0)));
    default:`);
};
