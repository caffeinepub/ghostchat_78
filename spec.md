# GhostChat - Realistic AI Voice

## Current State
App has AI chat with basic browser TTS (Web Speech API) which sounds robotic. Voice features include mic input and auto-answer mode.

## Requested Changes (Diff)

### Add
- Realistic voice using Web Speech API with best available natural voice selection
- Voice quality settings: optimized rate (0.9), pitch (1.0), volume (1.0) for natural AI-like tone
- Smart voice picker that selects highest-quality English voice (Google/Microsoft/Natural voices preferred)
- Text preprocessing before TTS: strip markdown symbols, clean whitespace, handle special characters
- Skip/Stop button to interrupt AI speech mid-sentence
- Visual speaking indicator (animated waveform or pulsing dot) when AI is talking

### Modify
- TTS engine: upgrade voice selection logic to prefer neural/natural voices
- Chat page: add stop-speech button that appears while AI is speaking
- Text sent to TTS: clean markdown (**, ##, *, backticks) before speaking

### Remove
- Nothing removed

## Implementation Plan
1. Create `useRealisticTTS` hook with smart voice selection (prefer Google/Microsoft natural voices)
2. Text cleaner function: strip markdown, collapse whitespace, normalize punctuation
3. Add speaking state + stop button in AIChatPage header
4. Replace existing TTS calls with new hook
5. Auto-answer remains ON by default
