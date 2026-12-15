# Promo display — TV kiosk setup

A promo display is a TV in the dining hall (or facing the queue) that shows offers, a product spotlight with a live
"ordered N times today" counter, and today's best sellers. It runs the NOBO web app at `/#/display` in a full-screen
browser. It never signs in as a person: it is paired once with a code.

## What you need

- A TV with HDMI, and one of:
  - **Mini PC / stick PC with Windows 10/11** (recommended): Chrome or Edge in kiosk mode.
  - **Android TV box**: a kiosk browser app (for example *Fully Kiosk Browser*), or Chrome in full screen.
- Network access to the NOBO web app. A wired connection is best; Wi-Fi works.
- No keyboard is needed after setup (a remote or a mouse for the first minute is enough).

## 1. Create the display in NOBO

1. Sign in to NOBO with a user who has **Displays.Manage**. The page sits under **Sales → Promo displays** and is behind the
   `sales.displays` feature flag; for a company, the flag must be ON for that company (a TV has no user, so an *Internal*
   flag works only with a company **ForceOn** override).
2. Select the branch the TV is in (top of the sidebar), then **New display** and give it a name (e.g. "Dining hall TV").
3. Choose the orientation (landscape 1920×1080 first; portrait 1080×1920 if the TV is mounted on its side), the counter
   minimum (default 10) and, if wanted, an English second line.

## 2. Open the display page on the TV

The address is the NOBO web app followed by `#/display`, for example:

```
https://<your NOBO web address>/#/display
```

The TV shows a 6-character code (valid 10 minutes; a new one appears by itself when it expires).

## 3. Pair

In NOBO, on the display's page, type the code from the TV in **Code shown on the TV** and press **Pair**. Within a few
seconds the TV starts showing its slides. The TV keeps its own credential in the browser; nobody's password is stored on it.

- **Replaced TV / reset browser**: open `#/display` again on the new device and pair the same display again. The old device
  stops at once.
- **Lost / stolen TV box**: press **Revoke** on the display's page. The device stops on its next call (within a minute).

## 4. Kiosk mode

### Windows mini PC (Chrome or Edge)

1. Create a shortcut with this target (one line), adjusting the address:

   **Chrome**
   ```
   "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk "https://<your NOBO web address>/#/display" --noerrdialogs --disable-session-crashed-bubble --disable-infobars --no-first-run --autoplay-policy=no-user-gesture-required --user-data-dir="C:\NoboDisplay\profile"
   ```

   **Edge**
   ```
   "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --kiosk "https://<your NOBO web address>/#/display" --edge-kiosk-type=fullscreen --noerrdialogs --no-first-run --user-data-dir="C:\NoboDisplay\profile"
   ```

   The separate `--user-data-dir` keeps the display's credential in its own profile (not mixed with anyone's browsing).
2. Start it automatically: press `Win+R`, type `shell:startup`, and copy the shortcut there.
3. Sign the PC in automatically to a local account used only for the display (Windows *netplwiz*).
4. Keep the screen on: *Settings → System → Power* → Screen and Sleep **Never**. Turn off screen savers.
5. Turn off Windows Update restarts during opening hours (*Settings → Windows Update → Active hours*).
6. To leave kiosk mode: `Alt+F4`.

### Android TV box

1. Install a kiosk browser (e.g. Fully Kiosk Browser), set its start URL to `https://<your NOBO web address>/#/display`.
2. Turn on: *Launch on boot*, *Keep screen on*, *Hide status bar / navigation bar*, *Auto-reload on network reconnect*.
3. In the TV's own settings turn off sleep / screen saver / energy saving.

## How the TV behaves

- Rotates the enabled slides that are scheduled **now, in the company's time zone**, each for its own duration, with a
  fade. Nothing to click; no sound; the cursor is hidden.
- Asks for new content and counters **every minute** (one small request each; the content is only re-sent when it changed).
- **Counters**: shown only from the display's minimum (e.g. 10); below it the slide shows without a number. Products sold by
  weight never show a counter. Refunds are not subtracted: the counter means "ordered".
- **Offline**: keeps showing the last content and images it received, with a small red dot in the corner; it catches up
  when the network is back.
- **Daily reload at 05:00** company time (picks up app updates).
- Shows "this screen is not enabled" if the feature is turned off for the company, and checks again every 5 minutes.

## Troubleshooting

| What you see | What to do |
|---|---|
| The pairing code keeps changing | It expired (10 minutes). Type the new one. |
| "Wrong or expired code" in NOBO | Type the code currently on the TV; check the branch selected in NOBO. |
| Red dot in the corner | The TV has no network or NOBO is unreachable; the last content keeps showing. |
| Back to the pairing code by itself | The display was revoked or paired on another device; pair again. |
| A product slide is missing | The product is not sold at this branch any more (the admin page warns "not sold here"). |
| No number on a spotlight | Fewer orders today than the display's minimum, or the product is sold by weight. |
| The price on the TV is not what the cashier charges | The slide has its own price; the admin page warns about it. Create the offer as a real product. |
