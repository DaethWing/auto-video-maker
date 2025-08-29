import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { createFFmpeg, fetchFile } from '@ffmpeg/ffmpeg';

const ffmpeg = createFFmpeg({ log: true });

export default function AutoVideoMaker() {
  const [clips, setClips] = useState([]);
  const [music, setMusic] = useState(null);
  const [duration, setDuration] = useState('10min');
  const [processing, setProcessing] = useState(false);
  const [output, setOutput] = useState(null);

  const handleClipUpload = (e) => {
    setClips([...clips, ...e.target.files]);
  };

  const handleMusicUpload = (e) => {
    setMusic(e.target.files[0]);
  };

  const processVideo = async () => {
    if (!ffmpeg.isLoaded()) {
      await ffmpeg.load();
    }
    setProcessing(true);
    setOutput(null);

    // Load clips into ffmpeg FS
    for (let i = 0; i < clips.length; i++) {
      ffmpeg.FS('writeFile', clips[i].name, await fetchFile(clips[i]));
    }

    // Concatenate videos (basic example)
    let concatList = clips.map((c) => `file '${c.name}'`).join('\n');
    ffmpeg.FS('writeFile', 'file_list.txt', concatList);

    let outName = duration === '1min' ? 'short.mp4' : 'long.mp4';
    await ffmpeg.run('-f', 'concat', '-safe', '0', '-i', 'file_list.txt', '-c', 'copy', outName);

    // If short video and music provided, mix audio with ducking (simplified)
    if (duration === '1min' && music) {
      ffmpeg.FS('writeFile', music.name, await fetchFile(music));
      await ffmpeg.run(
        '-i', outName,
        '-i', music.name,
        '-filter_complex', '[1:a]volume=0.2[a1];[0:a][a1]amix=inputs=2:duration=first:dropout_transition=2',
        '-c:v', 'copy', 'final.mp4'
      );
      outName = 'final.mp4';
    }

    const data = ffmpeg.FS('readFile', outName);
    const url = URL.createObjectURL(new Blob([data.buffer], { type: 'video/mp4' }));
    setOutput(url);
    setProcessing(false);
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Auto Video Maker</h1>

      <div className="mb-4">
        <label className="block font-semibold mb-2">Upload Clips</label>
        <input type="file" multiple accept="video/*" onChange={handleClipUpload} />
      </div>

      <div className="mb-4">
        <label className="block font-semibold mb-2">Select Duration</label>
        <select value={duration} onChange={(e) => setDuration(e.target.value)} className="border p-2 rounded">
          <option value="10min">10 Minutes</option>
          <option value="1min">1 Minute Highlight</option>
        </select>
      </div>

      {duration === '1min' && (
        <div className="mb-4">
          <label className="block font-semibold mb-2">Upload Background Music</label>
          <input type="file" accept="audio/*" onChange={handleMusicUpload} />
        </div>
      )}

      <button
        onClick={processVideo}
        disabled={processing || clips.length === 0}
        className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 disabled:opacity-50"
      >
        {processing ? 'Processing...' : 'Generate Video'}
      </button>

      {output && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6">
          <h2 className="text-lg font-bold mb-2">Result</h2>
          <video controls src={output} className="w-full rounded shadow" />
          <a href={output} download="output.mp4" className="block mt-2 text-blue-600 underline">Download</a>
        </motion.div>
      )}
    </div>
  );
}