# Controller test form

One copy for each controller. It takes about 10 minutes. Write only what you see. Leave a box empty if you did not check it.

## 1. Before you start (1 minute)

- [ ] Charge the controller and close every game and launcher.
- [ ] Use a computer with Chrome or Edge, and a USB cable that carries data.

| What                                              | Your answer |
| ------------------------------------------------- | ----------- |
| Controller, with model number                     |             |
| Date (YYYY-MM-DD)                                 |             |
| Browser and version                               |             |
| System, such as Windows 11                        |             |
| Connection: USB or Bluetooth                      |             |
| New, used or repaired? Any fault you already know |             |

The model number is printed on the back or inside the battery space. **Do not write down the serial number.**

## 2. Sticks and buttons (5 minutes)

Open https://bracketsight.com/ and connect the controller. Choose **Start full test** and follow every step.

| What the result shows                | Left | Right |
| ------------------------------------ | ---- | ----- |
| Offset                               |      |       |
| Scatter                              |      |       |
| Shortest reach                       |      |       |
| Trigger travel, such as 0.00 to 1.00 |      |       |

- Buttons seen: \_\_\_ of 16. Not seen: \_\_\_\_\_\_\_\_
- [ ] The drawing followed the correct stick and the correct buttons.
- [ ] The names on screen match the controller. If not, what was wrong? \_\_\_\_\_\_\_\_
- [ ] I ran the test a second time. Offset, left \_\_\_ and right \_\_\_

## 3. Vibration (1 minute)

Open https://bracketsight.com/controller-vibration-test/ and finish the test.

- Result: both motors / one motor / nothing felt / not supported here
- Low, heavy motor felt on the: left / right / both sides

## 4. Unplug it (1 minute)

- [ ] Start a test, then pull the cable. The page said “Controller disconnected” and showed no result.
- [ ] Connect it again and press a button. The page found it.

## 5. Photos (2 minutes)

Take them in daylight, with nothing private in the picture.

1. The whole front.
2. The whole back. **Cover the serial number with tape first.**
3. One stick from the side, close up.
4. The screen with the finished result. Check that no name, email or other tab is visible.
5. For a DualSense: the small reset hole on the back, close up.

## 6. Anything unusual?

Notes:

## Then

Send me the form and the photos, and I will add them. To do it yourself, add one record to `src/data/tested-controllers.ts`, put the photo in `public/tested/`, and run `npm run check`. The controller then shows “Tested by us” with the date on the home page and on “How we test”.

Optional, for tuning the limits: run `npm run build:preview && npm run preview`, open http://localhost:4322/#record, finish the full test and choose **Save recording**.
