"use strict"

const BakeryMusic = (() => {
  const chords = {
    F: [41, 53, 57, 60], C: [48, 55, 60, 64], Dm: [38, 53, 57, 62], Am: [45, 52, 57, 60],
    Bb: [46, 53, 58, 62], Gm: [43, 53, 58, 62], C7: [43, 52, 58, 60],
    G: [43, 55, 59, 62], D: [38, 54, 57, 62], Em: [40, 55, 59, 64], Bm: [47, 54, 59, 62],
    D7: [45, 54, 60, 62], G6: [43, 55, 59, 64],
  }
  const waltz = {
    beat: 78, steps: 6, scale: [65, 67, 69, 70, 72, 74, 76, 77, 79],
    phrases: [
      "F:305060 Am:500320 Dm:100305 C:200000 Bb:406580 F:500310 Gm:204320 C7:200005",
      "F:305068 Am:700530 Dm:650301 Am:300000 Bb:406580 F:503020 C7:200432 F:100000",
      "Dm:605300 Am:503200 Bb:406508 F:300005 Gm:204060 Dm:503010 Gm:234060 C7:500020",
      "F:305060 C:500702 Dm:803560 Am:300210 Bb:406580 F:500320 C7:203420 F:100000",
    ],
  }
  const carol = {
    beat: 112, steps: 8, scale: [67, 69, 71, 72, 74, 76, 78, 79, 81],
    phrases: [
      "G:30550321 D:20002005 Em:60300532 Bm:30000050 C:40660865 G:30500010 Am:20342032 D:50000020",
      "G:30550321 D:20052005 Em:65030865 Bm:30000053 C:40660865 G:30500210 D7:20354032 G:10000000",
      "C:80650046 G:50300035 Am:60420034 Em:50300010 C:40650806 G:90350003 Am:20650432 D7:50000005",
      "G:30550321 D:20002005 Em:60300865 Bm:30005030 C:40660865 G:30500210 D7:25432050 G6:10000000",
    ],
  }
  const scores = { classic: waltz, christmas: carol }
  async function render(id) {
    const score = scores[id]
    const bars = score.phrases.join(" ").split(" ")
    const step = 30 / score.beat, length = bars.length * score.steps * step
    const rate = 24000
    const ctx = new OfflineAudioContext(2, Math.round(rate * length), rate)
    const bells = score === carol
    function voice(pan) {
      const bus = ctx.createStereoPanner()
      bus.pan.value = pan
      bus.connect(ctx.destination)
      const delay = ctx.createDelay(), echo = ctx.createGain()
      delay.delayTime.value = step * 1.5
      echo.gain.value = .13
      bus.connect(delay).connect(echo).connect(ctx.destination)
      return bus
    }
    const lead = voice(.13), keys = voice(-.23), bass = voice(0), sparkle = voice(.32)
    function tone(bus, at, hz, volume, duration, attack = .008) {
      const osc = ctx.createOscillator(), amp = ctx.createGain()
      osc.frequency.value = hz
      amp.gain.setValueAtTime(0, at)
      amp.gain.linearRampToValueAtTime(volume, at + attack)
      amp.gain.exponentialRampToValueAtTime(.00005, at + duration)
      osc.connect(amp).connect(bus)
      osc.start(at)
      osc.stop(at + duration)
    }
    const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)
    bars.forEach((bar, i) => {
      const [chord, tune] = bar.split(":")
      const [root, ...notes] = chords[chord]
      const start = i * score.steps * step
      const end = i === bars.length - 1
      tone(bass, start, hz(root), .15, 1.55, .033)
      tone(bass, start, hz(root + 12), .055, 1, .018)
      if (bells && !end) tone(bass, start + 4 * step, hz(root + 7), .087, .83)
      for (const tick of end ? [0] : bells ? [2, 6] : [2, 4]) {
        notes.forEach((n, j) => {
          const at = start + step * tick + j * .021
          tone(keys, at, hz(n), .055, bells ? .78 : 1.4, .02)
          tone(keys, at, hz(n) * 2.002, .011, .48)
        })
      }
      for (let j = 0; j < tune.length; j++) {
        const degree = Number(tune[j])
        if (!degree) continue
        const f = hz(score.scale[degree - 1]), accent = j % 2 ? .78 : 1
        const at = start + step * j + (bells && j % 2 ? .023 : 0)
        tone(lead, at, f, .125 * accent, bells ? 1.35 : 1.85, bells ? .006 : .019)
        tone(lead, at, f * 2.003, .032 * accent, .72)
        tone(lead, at, f * (bells ? 4.18 : 3.006), bells ? .016 : .009, .4)
        if (!end && i % 8 >= 4 && !j) tone(sparkle, at, f * 2, .037, 1.62)
      }
      if (bells && !end && i % 8 < 6) {
        for (const tick of [0, 4]) {
          for (const [n, freq] of [2120, 3630, 4710, 6410].entries()) {
            tone(sparkle, start + tick * step + .012 * n, freq + tick * 9, .0035, .15 + n * .028, .002)
          }
        }
      }
    })
    return ctx.startRendering()
  }

  function player(context) {
    const tracks = new Map()
    let source, gain, track, level, recording
    function stop() {
      recording?.pause()
      recording = null
      if (!source) return
      const at = context.currentTime
      gain.gain.setTargetAtTime(0, at, .038)
      source.stop(at + .22)
      source = gain = null
    }
    function start(buffer) {
      if (!level || source) return
      gain = context.createGain()
      gain.gain.value = 0
      gain.gain.setTargetAtTime(level, context.currentTime, .18)
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(gain).connect(context.destination)
      source.start()
    }
    function play(id, volume) {
      level = volume / 100
      if (!level) {
        track = null
        return stop()
      }
      const file = MoonThemes.choose(id).music
      if (file) {
        if (track !== id) {
          stop()
          track = id
          recording = new Audio(window.moonAudio?.[id] ?? file)
          recording.loop = true
        }
        recording.volume = level
        if (recording.paused) recording.play().catch(() => {})
        return
      }
      if (track === id) {
        gain?.gain.setTargetAtTime(level, context.currentTime, .035)
        return
      }
      if (!window.OfflineAudioContext) return
      stop()
      track = id
      if (!tracks.has(id)) tracks.set(id, render(id))
      tracks.get(id).then((buffer) => {
        if (track === id) start(buffer)
      }).catch(() => {
        tracks.delete(id)
        if (track === id) track = null
      })
    }
    play.pause = () => recording?.pause()
    return play
  }
  return { render, player }
})()
