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
  ifixitSolder: {
    name: 'iFixit, how to solder and desolder',
    url: 'https://www.ifixit.com/Guide/How+To+Solder+and+Desolder+Connections/750',
  },
  ifixitBattery: {
    name: 'iFixit, what to do with a swollen battery',
    url: 'https://www.ifixit.com/Wiki/What_to_do_with_a_swollen_battery',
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
  sonyEdgeModule: {
    name: 'PlayStation, replacing a DualSense Edge stick module',
    url: 'https://www.playstation.com/en-us/support/hardware/edge-replace-stick/',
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
  xboxWarrantyUs: {
    name: 'Microsoft hardware warranty, US and Canada',
    url: 'https://download.microsoft.com/download/ccebd527-a975-4a91-95f1-0091f49a7e36/HW-WARR-EN-NA(05-25)v.1.pdf',
  },
  xboxWarrantyEu: {
    name: 'Microsoft hardware warranty, EEA, UK and Switzerland',
    url: 'https://download.microsoft.com/download/7/0/c/70c98e27-16bb-49e5-958a-64358cc34a11/HW-WARR-EN-EU(10-24)v.1.pdf',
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
