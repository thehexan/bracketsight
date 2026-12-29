import type { SourceKey } from '../../data/sources.ts';
import type { Action, Case, Family } from '../engine/repair.ts';

export type Advice = { title: string; why: string; steps: string[]; sources: SourceKey[] };
/** Microsoft offers its recalibration tool for "minor" stick issues, which only a steady reading could be. */
const microsoftTool = (c: Case) => c.family === 'xbox' && c.problem === 'offset';
const MICROSOFT_STEP =
  'First try the recalibration tool in Microsoft’s Xbox Accessories app. It is free, but Microsoft says it does not fix drift from normal wear.';
const sony = (f: Family) => f === 'dualsense' || f === 'edge' || f === 'dualshock4';

/** The words for each action. Every factual claim here is listed in docs/sources.md. */
export function advise(action: Action, c: Case): Advice {
  switch (action) {
    case 'test':
      return {
        title: 'Test it before you spend anything',
        why: 'The test shows the input that your browser receives. It cannot identify a damaged part by itself, but it tells you whether the stick settles off center, and whether it does so every time.',
        steps: [
          'Run the stick drift test. It takes about 30 seconds.',
          'Notice whether the problem shows in one game or in several.',
          'Come back to this page. The result will be filled in for you.',
        ],
        sources: [],
      };
    case 'leave':
      return {
        title: 'Leave it alone',
        why: 'The stick rests close to center every time. Opening or calibrating a healthy controller can only make it worse.',
        steps: [
          'If a game still drifts, raise the deadzone in that game’s settings.',
          'Test again if the problem comes back. It may only show sometimes.',
        ],
        sources: [],
      };
    case 'settings':
      return {
        title: 'Look in that game’s settings first',
        why: 'Your other games do not show it. A game with a very small deadzone can make a tiny offset visible.',
        steps: [
          'Look for “deadzone” or “stick sensitivity” in the game’s controller settings.',
          'Raise the deadzone a little at a time until the movement stops. Your test result suggests a value to start with.',
          'Play another game for a while. If it drifts there too, change your answer here.',
        ],
        sources: ['ifixitDrift'],
      };
    case 'recheck':
      return {
        title: 'Test it again before you decide',
        why:
          c.done === 'replaced' && c.problem === 'unstable'
            ? 'A new stick should settle. If it does not, the part may be faulty or a solder joint may be loose.'
            : 'The last reading was not clear enough to act on.',
        steps: [
          'Use a different cable, or connect the other way: USB or Bluetooth.',
          'Try a second browser.',
          'Run the full test twice and compare the two results.',
        ],
        sources: [],
      };
    case 'warranty':
      return {
        title: 'Ask for a warranty repair first',
        why:
          c.warranty === 'yes'
            ? 'It costs you least, and opening the controller yourself could give the maker a reason to refuse.'
            : 'If it is still covered, a repair may cost nothing. Find out before you open it.',
        steps: [
          'Do not open the controller.',
          c.family === 'joycon'
            ? 'In the EEA, the UK and Switzerland, Nintendo repairs Joy-Con sticks without charge until further notice, even when they are worn or the warranty has ended. It may refuse one that someone else has opened.'
            : sony(c.family)
              ? 'In the US and Canada, Sony’s accessory warranty lasts one year from the date of purchase and asks for proof of purchase. Other countries have their own terms.'
              : c.family === 'xbox'
                ? 'In the US, Canada, the EEA, the UK and Switzerland, Microsoft covers a standard Xbox controller for 90 days and an Elite Series 2 for one year. Normal wear is not included. Have your receipt ready.'
                : 'Look up the terms for your country on the maker’s site, and find your receipt.',
          'Describe the problem, and keep a copy of your test result.',
        ],
        sources:
          c.family === 'joycon'
            ? ['nintendoRepair']
            : sony(c.family)
              ? ['sonyWarranty', 'sonyHelp']
              : c.family === 'xbox'
                ? ['xboxWarrantyUs', 'xboxWarrantyEu']
                : [],
      };
    case 'clean':
      return {
        title: 'Clean around the stick first',
        why: 'It costs almost nothing and does not open the controller. Dirt can cause drift. Wear can too, and cleaning will not cure that, so test again afterward.',
        steps: [
          'Switch the controller off and unplug it.',
          'Dampen a cotton swab with 90% isopropyl alcohol. It should not drip.',
          'Clean around the dome of the stick, turning it as you go.',
          'Let it dry completely, then run the same test again and compare.',
          ...(c.family === 'joycon'
            ? ['Nintendo also asks you to update the controller and calibrate the stick in the console’s settings.']
            : []),
        ],
        sources: c.family === 'joycon' ? ['ifixitSwitch', 'nintendoRepair'] : ['ifixitDrift'],
      };
    case 'module':
      return {
        title: 'Swap the stick module',
        why: 'The DualSense Edge is built for this. The whole stick lifts out, with no soldering.',
        steps: [
          'Buy a stick module made for the DualSense Edge.',
          'Switch the controller off and unplug it, then follow Sony’s or iFixit’s steps. iFixit rates the job very easy.',
          'Run the same test again and compare.',
        ],
        sources: ['sonyEdgeModule', 'ifixitEdge'],
      };
    case 'solder':
      return {
        title: 'Replace the stick yourself',
        why: 'If cleaning did not help, the stick is likely worn, and iFixit says replacing it is the only cure for wear.',
        steps:
          c.family === 'dualsense'
            ? [
                'Read the whole iFixit guide first. It rates the job difficult, allows 1 to 4 hours and needs intermediate soldering skill.',
                'Have the new part ready before you start. Removing the old one destroys it.',
                'Test before and after. A new stick may rest off center until it is calibrated.',
              ]
            : c.family === 'xbox'
              ? [
                  ...(microsoftTool(c) ? [MICROSOFT_STEP] : []),
                  'For an Xbox Series X/S controller, read the whole iFixit guide first. It rates the job difficult, allows 1 to 4 hours and needs intermediate soldering skill. Other models need their own guide.',
                  'Have the new part ready before you start. Removing the old one destroys it.',
                  'Recalibrate the new stick with Microsoft’s tool, then run the same test again.',
                ]
              : [
                  'Find a repair guide for your exact model, and read all of it before you buy a part.',
                  'Have the new part ready before you start.',
                  'Test before and after.',
                ],
        sources:
          c.family === 'dualsense'
            ? ['ifixitDualSense', 'ifixitDrift']
            : c.family === 'xbox'
              ? ['ifixitXbox', 'xboxRecalibrate']
              : ['ifixitDrift'],
      };
    case 'shop':
      return {
        title: 'Compare a repair shop with a new controller',
        why:
          c.family === 'joycon'
            ? 'If cleaning did not help, the stick is likely worn. Ask Nintendo before a shop, because it may refuse a controller that someone else has opened.'
            : 'If cleaning did not help, the stick is likely worn and needs replacing. On a standard DualSense that means soldering.',
        steps: [
          ...(microsoftTool(c) ? [MICROSOFT_STEP] : []),
          'Ask for a full price that includes the part, and what guarantee comes with the work.',
          'Enter the prices below to compare them.',
          'Test the controller before you hand it over and again when you get it back.',
        ],
        sources:
          c.family === 'joycon'
            ? ['ifixitSwitch', 'nintendoRepair']
            : microsoftTool(c)
              ? ['ifixitDrift', 'xboxRecalibrate']
              : ['ifixitDrift'],
      };
    case 'calibrate':
      return {
        title: 'Calibrate the new stick',
        why: 'This is what calibration is for: teaching the controller where a replacement stick rests.',
        steps:
          sony(c.family) && c.family !== 'edge'
            ? [
                'Use the open-source dualshock-tools site, in Chrome or Edge on a computer, with a USB cable.',
                'Read its warnings first. It says that calibrating without replacing the stick can make the problem worse, with no way to undo it.',
                'Run the same test again and compare.',
              ]
            : c.family === 'joycon'
              ? ['Calibrate the stick in the console’s controller settings.', 'Run the same test again and compare.']
              : c.family === 'xbox'
                ? [
                    'Open the Xbox Accessories app and use its recalibration tool. Microsoft offers it for the Xbox Wireless Controller and the Elite Series 2.',
                    'Run the same test again and compare.',
                  ]
                : [
                    'Look for a calibration step in the maker’s own app or manual.',
                    'Run the same test again and compare.',
                  ],
        sources:
          sony(c.family) && c.family !== 'edge'
            ? ['dualshockTools']
            : c.family === 'joycon'
              ? ['nintendoRepair']
              : c.family === 'xbox'
                ? ['xboxRecalibrate']
                : [],
      };
  }
}
