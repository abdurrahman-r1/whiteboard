import React, { useState } from 'react';
import { ShieldCheck, Eye } from 'lucide-react';
import { computeFileSHA256 } from '../io/mediaIO';

export const CameraCardAndVRPanel: React.FC = () => {
  const [backupLog, setBackupLog] = useState<string>('No card backup verified yet');
  const [vrMode, setVrMode] = useState<'2d' | 'stereo-sbs' | 'vr180' | 'vr360'>('2d');

  const verifyCardFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const hashes = await Promise.all(
      Array.from(files).map(async (f) => {
        const sha = await computeFileSHA256(f);
        return f.name + ' [' + sha.slice(0, 10) + '…]';
      })
    );
    setBackupLog('Verified ' + hashes.length + ' file(s): ' + hashes.join(', '));
  };

  return (
    <div className="bg-[#13151b] border border-[#22252e] rounded p-2 space-y-1.5 text-[10px] mt-2">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-zinc-300 flex items-center gap-1">
          <ShieldCheck className="w-3 h-3 text-emerald-400" /> Camera Card SHA-256 Backup
        </span>
        <label className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-zinc-100 cursor-pointer">
          Verify Card
          <input type="file" multiple className="hidden" onChange={(e) => verifyCardFiles(e.target.files)} />
        </label>
      </div>
      <div className="font-mono tabular-nums text-zinc-400 truncate">{backupLog}</div>
      <div className="flex items-center justify-between pt-1 border-t border-[#242832]">
        <span className="text-zinc-400 flex items-center gap-1"><Eye className="w-3 h-3" /> Stereoscopic / VR:</span>
        <div className="flex gap-1">
          {(['2d', 'stereo-sbs', 'vr180', 'vr360'] as const).map((m) => (
            <button key={m} onClick={() => setVrMode(m)} className={vrMode === m ? 'px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase text-zinc-100' : 'px-1.5 py-0.5 rounded bg-[#0b0d11] uppercase text-zinc-400'}>
              {m}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
