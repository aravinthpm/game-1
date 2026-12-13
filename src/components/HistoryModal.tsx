import React from 'react';
import { X } from 'lucide-react';
import type { ScenarioData } from '../engine/types';
import { HistoricalExplorer } from './HistoricalExplorer';

interface HistoryModalProps {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioData;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  open,
  onClose,
  scenario,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-slate-50 p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              36-Month Historical Demand Reference (Seed: {scenario.seed})
            </h2>
            <p className="text-xs text-slate-500">
              Inspect the 36-Month History, Year-over-Year Jan–Dec comparison, or copy the demand table into Excel/Sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <HistoricalExplorer scenario={scenario} />
      </div>
    </div>
  );
};
