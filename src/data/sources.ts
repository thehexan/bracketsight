/** External pages the text relies on. The same list is recorded in docs/sources.md. */
export const sources = {
  ifixitDrift: {
    name: 'iFixit, PS5 controller stick drift',
    url: 'https://www.ifixit.com/Troubleshooting/DualSense/Controller+Stick+Drift/538813',
  },
  ifixitDualSense: {
    name: 'iFixit, DualSense joystick replacement',
    url: 'https://www.ifixit.com/Guide/DualSense+Joystick+Replacement/142488',
  },
  ifixitEdge: {
    name: 'iFixit, DualSense Edge joysticks replacement',
    url: 'https://www.ifixit.com/Guide/DualSense+Edge+Joysticks+Replacement/176111',
  },
  ifixitSwitch: {
    name: 'iFixit, Switch Pro Controller joystick drift',
    url: 'https://www.ifixit.com/Troubleshooting/Switch_Pro_Controller/Joystick+Drift/481790',
  },
  dualshockTools: { name: 'dualshock-tools', url: 'https://dualshock-tools.github.io/' },
  sonyWarranty: {
    name: 'PlayStation accessories warranty, US and Canada',
    url: 'https://www.playstation.com/en-us/legal/warranties/accessories/',
  },
  sonyHelp: {
    name: 'PlayStation, DualSense troubleshooting',
    url: 'https://www.playstation.com/en-us/support/hardware/troubleshoot-dualsense/',
  },
  sonyEdgeHelp: {
    name: 'PlayStation, DualSense Edge troubleshooting',
    url: 'https://www.playstation.com/en-us/support/hardware/edge-troubleshoot/',
  },
  sonyConnect: {
    name: 'PlayStation, DualSense with PC, Mac and phones',
    url: 'https://www.playstation.com/en-us/support/hardware/pair-dualsense-controller-bluetooth/',
  },
  ifixitXbox: {
    name: 'iFixit, Xbox Series X/S controller joystick replacement',
    url: 'https://www.ifixit.com/Guide/Xbox+Series+X-S+Wireless+Controller+Joystick+Replacement/179645',
  },
  ifixitHall: {
    name: 'iFixit, Hall effect joysticks',
    url: 'https://www.ifixit.com/Wiki/Hall-Effect_Joysticks',
  },
  nintendoRepair: {
    name: 'Nintendo, Joy-Con control stick repairs',
    url: 'https://www.nintendo.com/en-gb/Support/Repair/Joy-Con-Control-Sticks-Are-Not-Responding-or-Respond-Incorrectly-responsiveness-syndrome-or-so-called-drifting--1867803.html',
  },
  xboxRecalibrate: {
    name: 'Xbox, controller recalibration tool',
    url: 'https://support.xbox.com/en-US/help/hardware-network/controller/controller-calibration-tool',
  },
  xboxElite: {
    name: 'Xbox, Elite Series 2 replacement components',
    url: 'https://support.xbox.com/en-US/help/hardware-network/warranty-service/xbox-elite-series-2-controller',
  },
  xboxUpdate: {
    name: 'Xbox, update a controller',
    url: 'https://support.xbox.com/en-US/help/hardware-network/controller/update-xbox-wireless-controller',
  },
  xboxConnect: {
    name: 'Xbox, connect a controller to a PC',
    url: 'https://support.xbox.com/en-US/help/hardware-network/controller/connect-xbox-wireless-controller-to-pc',
  },
  mdnRumble: {
    name: 'MDN, playEffect',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect',
  },
  w3cGamepad: { name: 'W3C Gamepad specification', url: 'https://w3c.github.io/gamepad/' },
} as const;
export type SourceKey = keyof typeof sources;
