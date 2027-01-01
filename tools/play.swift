// Plays notes on real sampled instruments and writes one WAV per part. No window, no waiting:
// it renders faster than it plays. macOS only.
//
//   swiftc -O play.swift -o play && ./play song.json out/
//
// song.json:
//   { "total": 4,
//     "parts": [
//       { "name": "lead",    "program": 10,                  "notes": [{ "t": 0, "n": 72, "v": 90, "d": 1.5 }] },
//       { "name": "strings", "file": "/path/to/Strings.exs", "notes": [{ "t": 0, "n": 48, "v": 60, "d": 3.5 }] } ] }
//
// t start in seconds · n MIDI note (60 is middle C) · v how hard, 1 to 127 · d how long in seconds
// file     an instrument: .sf2, .dls, .exs or .aupreset
// program  with no file, a General MIDI instrument counted from 0 (10 music box, 0 piano, 40 violin), from the Mac's
//          own bank, or for a .sf2 or .dls file the instrument to take from it
//
// Check the licence of any bank before the film goes out (references/product-film.md, part 4).
import AVFoundation

struct Note: Decodable { let t: Double, n: UInt8, v: UInt8, d: Double }
struct Part: Decodable { let name: String, file: String?, program: UInt8?, notes: [Note] }
struct Song: Decodable { let total: Double, parts: [Part] }

let args = CommandLine.arguments
guard args.count == 3 else { print("usage: play song.json out-folder"); exit(2) }
let song = try JSONDecoder().decode(Song.self, from: Data(contentsOf: URL(fileURLWithPath: args[1])))
try FileManager.default.createDirectory(atPath: args[2], withIntermediateDirectories: true)

let rate = 48000.0, block: AVAudioFrameCount = 256
let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2)!
let macBank = "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls"

for part in song.parts {
  let engine = AVAudioEngine(), sampler = AVAudioUnitSampler()
  engine.attach(sampler); engine.connect(sampler, to: engine.mainMixerNode, format: format)
  try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: block)
  try engine.start()
  let bank = URL(fileURLWithPath: part.file ?? macBank)
  if ["sf2", "dls"].contains(bank.pathExtension.lowercased()) {
    try sampler.loadSoundBankInstrument(at: bank, program: part.program ?? 0, bankMSB: 0x79, bankLSB: 0)
  } else { try sampler.loadInstrument(at: bank) }

  // Every note becomes a start and a stop, in order; at the same moment the stops go first.
  var events: [(at: Int, on: Bool, note: UInt8, velocity: UInt8)] = []
  for n in part.notes { events.append((Int(n.t * rate), true, n.n, n.v)); events.append((Int((n.t + n.d) * rate), false, n.n, 0)) }
  events.sort { $0.at != $1.at ? $0.at < $1.at : (!$0.on && $1.on) }

  let settings: [String: Any] = [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: rate, AVNumberOfChannelsKey: 2, AVLinearPCMBitDepthKey: 32, AVLinearPCMIsFloatKey: true]
  let out = try AVAudioFile(forWriting: URL(fileURLWithPath: args[2]).appendingPathComponent(part.name + ".wav"), settings: settings)
  let buffer = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: block)!
  let end = Int(song.total * rate)
  var now = 0, next = 0, peak: Float = 0
  while now < end {
    while next < events.count && events[next].at <= now {
      let e = events[next]; next += 1
      if e.on { sampler.startNote(e.note, withVelocity: e.velocity, onChannel: 0) } else { sampler.stopNote(e.note, onChannel: 0) }
    }
    var step = min(Int(block), end - now)
    if next < events.count { step = min(step, events[next].at - now) } // stop exactly on the next note
    _ = try engine.renderOffline(AVAudioFrameCount(step), to: buffer)
    for c in 0..<2 { for i in 0..<Int(buffer.frameLength) { peak = max(peak, abs(buffer.floatChannelData![c][i])) } }
    try out.write(from: buffer); now += step
  }
  engine.stop()
  print(part.name, part.notes.count, "notes, peak", peak, peak == 0 ? "SILENT: does this bank hold that program?" : "")
}
