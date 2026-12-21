# Virtual Mic Output — Setup Guide

**Klavier** includes a built-in **Virtual Mic Mixer** that lets you route your grand piano audio — and optionally your own voice microphone — into the microphone input of **any application** (Discord, Zoom, Microsoft Teams, Google Meet, OBS, Twitch, VRChat, etc.) with a single click and **zero voice echo** in your headphones.

Because operating systems do not provide a virtual microphone cable by default, you need to install one lightweight virtual audio cable driver once.

---

## Step 1 — Install VB-Cable (Free, One-Time Setup)

1. Download **VB-Cable Virtual Audio Device** from the official website:
   [https://vb-audio.com/Cable/](https://vb-audio.com/Cable/)
2. Extract the downloaded `.zip` archive.
3. Right-click **`VBCABLE_Setup_x64.exe`** and choose **Run as administrator**.
4. Click **Install Driver**, then **restart your PC** so Windows registers the virtual audio cable cleanly.

> **Note:** After installation, Windows adds one pair of devices:
> - **CABLE Input** (playback device — Klavier sends the mixed piano + mic audio here)
> - **CABLE Output** (recording device — your voice/streaming app listens to this as a microphone)
>
> Keep your regular headphones or speakers as your **Windows default playback device** and your regular microphone as your **Windows default recording device**. Do **not** change your Windows system defaults to VB-Cable.

---

## Step 2 — Configure Klavier

1. Open **Klavier** and click the small dropdown arrow (**▾**) next to **`Mic Output`** in the top control bar.
2. Click **Refresh** if you just installed VB-Cable while Klavier was open.
3. Check the mixer settings:
   - **Mix my microphone**: Turn **On** if you want others to hear both your voice and the piano, or **Off** to send piano audio only.
   - **Physical Microphone**: Select your real microphone (do not pick a virtual cable here — Klavier hides virtual inputs automatically to prevent feedback loops).
   - **Virtual Cable Output**: Select **`[Virtual] CABLE Input (VB-Audio Virtual Cable)`**.
   - **Mic / Piano sliders**: Adjust the balance between your voice and piano volume.
4. Click **`Mic Output`** to activate routing. The button turns white and displays **`Mic Live`**.

---

## Step 3 — Select the Virtual Mic in Your App

Open the audio settings of whatever app you want to play piano into (Discord, Zoom, Microsoft Teams, Google Meet, OBS, etc.) and set:

- **Input Device / Microphone:** `CABLE Output (VB-Audio Virtual Cable)`
- **Output Device / Speakers:** Your normal headphones or speakers

### Recommended Voice-App Settings for Clean Piano Sound

Voice chat apps aggressively filter out music by default because their algorithms treat sustained piano chords as background noise. For the cleanest piano sound:

- **Discord** (`Settings → Voice & Video`):
  - Input Device: `CABLE Output (VB-Audio Virtual Cable)`
  - Turn **OFF** *Krisp / Noise Suppression*
  - Turn **OFF** *Echo Cancellation*
  - Turn **OFF** *Automatic Gain Control*
  - Turn **OFF** *Automatically determine input sensitivity* and lower the manual threshold slightly so soft notes come through cleanly
- **Zoom**: Enable **Original Sound for Musicians** in `Settings → Audio`.
- **OBS Studio**: Add an *Audio Input Capture* source set to `CABLE Output (VB-Audio Virtual Cable)` — no extra filters needed.

---

## Troubleshooting

- **"VB-Cable not found" in Klavier**: Make sure you ran `VBCABLE_Setup_x64.exe` as administrator and restarted Windows, then click **Refresh** in the `Mic Output` menu.
- **Piano notes sound muffled or cut off in voice chat**: Disable *Noise Suppression / Krisp* and *Echo Cancellation* in your voice app (see above).
- **Can I hear my own voice echoing?** No — Klavier routes your microphone exclusively to the virtual cable stream, never back to your headphones.
- **Want to stop sending audio?** Simply click **`Mic Live`** once to turn it off immediately.
