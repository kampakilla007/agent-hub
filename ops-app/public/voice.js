'use strict';
/* JSF OPS — Voice: mic (speech-to-text) + spoken replies (text-to-speech), both built into the
   browser (Web Speech API + speechSynthesis). No network calls of our own, no dependencies.
   NOTE: in Chrome/Edge the speech-recognition audio is sent to Google for transcription; the
   text-to-speech half is fully local. Device configs never pass through here. */
(() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const synth = window.speechSynthesis || null;
  const supported = { stt: !!SR, tts: !!synth };

  let rec = null, listening = false, pickedVoice = null, silenceTimer = null, hardTimer = null;

  function chooseVoice() {
    if (!synth) return null;
    const vs = synth.getVoices() || [];
    if (!vs.length) return null;
    const pref = [
      v => /en-US/i.test(v.lang) && /natural|neural|google|samantha|aria|jenny/i.test(v.name),
      v => /en-US/i.test(v.lang) && v.localService,
      v => /^en[-_]/i.test(v.lang),
      () => true,
    ];
    for (const test of pref) { const v = vs.find(test); if (v) return v; }
    return vs[0];
  }
  if (synth) { try { synth.onvoiceschanged = () => { pickedVoice = chooseVoice(); }; } catch {} pickedVoice = chooseVoice(); }

  // Turn coach/assistant markdown into something worth hearing: drop code fences (don't read code
  // aloud line by line), strip inline formatting, keep sentences.
  function speakable(text) {
    let s = String(text || '');
    s = s.replace(/```[\s\S]*?```/g, ' . Code block on screen. ');
    s = s.replace(/`([^`]+)`/g, '$1');
    s = s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
    s = s.replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-*]\s+/gm, ', ');
    s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    s = s.replace(/https?:\/\/\S+/g, ' link ');
    s = s.replace(/\s+/g, ' ').trim();
    return s.slice(0, 2000);
  }

  function cancel() { try { if (synth) synth.cancel(); } catch {} }

  function speak(text, opts = {}) {
    if (!synth) { opts.onend && opts.onend(); return; }
    cancel();
    const say = speakable(text);
    if (!say) { opts.onend && opts.onend(); return; }
    const u = new SpeechSynthesisUtterance(say);
    if (pickedVoice) { u.voice = pickedVoice; u.lang = pickedVoice.lang; } else u.lang = 'en-US';
    u.rate = opts.rate || 1.03; u.pitch = 1;
    let done = false; const fin = () => { if (done) return; done = true; opts.onend && opts.onend(); };
    u.onend = fin; u.onerror = fin;
    // Some engines silently drop long utterances; a watchdog guarantees onend fires.
    const ms = Math.min(60000, 1800 + say.length * 60);
    setTimeout(fin, ms);
    try { synth.speak(u); } catch { fin(); }
  }

  function clearTimers() {
    if (silenceTimer) { clearTimeout(silenceTimer); silenceTimer = null; }
    if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
  }

  function stopListening() {
    listening = false;
    clearTimers();
    if (rec) { try { rec.onend = null; rec.stop(); } catch {} try { rec.abort(); } catch {} rec = null; }
  }

  // listen({ onresult(finalText), oninterim(text), onend(finalText), onerror(msg),
  //          silenceMs, leadMs, maxMs })
  // One utterance, but tolerant of pauses: we run the recognizer in CONTINUOUS mode and decide the
  // end ourselves. Any speech resets a silence countdown, so you can pause to think mid-sentence and
  // it keeps listening; it only finalizes after a real gap (silenceMs). leadMs is a longer grace to
  // start talking, and maxMs is a hard safety cap. If the browser ends the session on its own (Chrome
  // cuts continuous sessions periodically), we transparently restart and keep the accumulated text.
  function listen(cb = {}) {
    if (!SR) { cb.onerror && cb.onerror('speech recognition not supported in this browser'); return () => {}; }
    cancel();                         // never listen while we're still talking
    stopListening();

    const SILENCE_MS = Math.max(1200, cb.silenceMs || 3000); // pause allowed mid-utterance
    const LEAD_MS    = Math.max(SILENCE_MS, cb.leadMs || 7000); // grace to begin speaking
    const MAX_MS     = Math.max(8000, cb.maxMs || 60000);    // hard cap on one utterance

    let finalText = '', got = false, heard = false, done = false;
    listening = true;

    const finish = () => {
      if (done) return; done = true;
      listening = false; clearTimers();
      if (rec) { try { rec.onend = null; rec.stop(); } catch {} try { rec.abort(); } catch {} rec = null; }
      const t = finalText.trim();
      if (got && t) cb.onresult && cb.onresult(t);
      cb.onend && cb.onend(t);
    };

    const armSilence = () => {
      if (silenceTimer) clearTimeout(silenceTimer);
      silenceTimer = setTimeout(finish, heard ? SILENCE_MS : LEAD_MS);
    };

    const build = () => {
      const r = new SR();
      r.lang = 'en-US'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
      r.onresult = e => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            const seg = res[0].transcript.trim();
            if (seg) finalText += (finalText && !/\s$/.test(finalText) ? ' ' : '') + seg;
            got = true;
          } else interim += res[0].transcript;
        }
        const show = (finalText + ' ' + interim).trim();
        if (show) { heard = true; cb.oninterim && cb.oninterim(show); }
        armSilence();                 // any speech resets the pause countdown
      };
      r.onspeechstart = () => { heard = true; armSilence(); };
      r.onerror = ev => {
        const msg = ev && ev.error || 'error';
        if (msg === 'no-speech' || msg === 'aborted') return;   // let the timers / restart decide
        finish(); if (msg) cb.onerror && cb.onerror(msg);
      };
      r.onend = () => {
        // Browser ended the session on its own. If the user hasn't really finished (silence timer
        // not yet fired) and we're still live, restart and keep listening with the text so far.
        if (done || !listening) return;
        try { rec = build(); rec.start(); } catch { finish(); }
      };
      return r;
    };

    hardTimer = setTimeout(finish, MAX_MS);
    try { rec = build(); rec.start(); armSilence(); }
    catch (e) { listening = false; clearTimers(); cb.onerror && cb.onerror(String(e.message || e)); }
    return stopListening;
  }

  window.Voice = {
    supported,
    speak, cancel,
    listen, stopListening,
    isListening: () => listening,
    isSpeaking: () => !!(synth && synth.speaking),
    speakable,
  };
})();
