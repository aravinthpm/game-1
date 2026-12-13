import React, { useState } from 'react';
import { Check, Cloud, HardDrive, MessageSquareHeart, Send, Star } from 'lucide-react';
import {
  isCloudLeaderboardEnabled,
  submitReview,
  type ReviewRecord,
} from '../engine/leaderboardApi';
import type { HorizonMonths } from '../engine/types';

interface ReviewFormProps {
  playerName: string;
  seed: string;
  horizon: HorizonMonths;
  compositeScore: number;
}

const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Loved It'];

export const ReviewForm: React.FC<ReviewFormProps> = ({
  playerName,
  seed,
  horizon,
  compositeScore,
}) => {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [name, setName] = useState(playerName);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ online: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setError('Pick a star rating first.');
      return;
    }
    setError(null);
    setSubmitting(true);
    const record: ReviewRecord = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      playerName: name.trim().slice(0, 80) || 'Anonymous',
      rating,
      comment: comment.trim().slice(0, 2000),
      seed,
      horizon,
      compositeScore,
    };
    const res = await submitReview(record);
    setSubmitting(false);
    setDone({ online: res.online });
  };

  if (done) {
    return (
      <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5 text-center shadow-xs">
        <Check className="mx-auto h-7 w-7 text-emerald-700" />
        <h2 className="mt-2 text-lg font-extrabold text-emerald-900">Thanks for the review!</h2>
        <p className="mt-1 text-xs text-emerald-800">
          {done.online
            ? 'Your feedback was sent to the team.'
            : 'Saved on this device — it will be collected from your browser storage.'}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareHeart className="h-5 w-5 text-rose-600" />
          <h2 className="text-base font-extrabold text-slate-900">Leave a Review</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
          {isCloudLeaderboardEnabled() ? (
            <>
              <Cloud className="h-3 w-3" /> Sent to the team
            </>
          ) : (
            <>
              <HardDrive className="h-3 w-3" /> Saved on this device
            </>
          )}
        </span>
      </div>

      <p className="text-xs text-slate-600">
        How was this run? Your rating and notes help tune the scenario difficulty.
      </p>

      <div>
        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Your Rating
        </span>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              className="cursor-pointer p-0.5"
            >
              <Star
                className={`h-7 w-7 transition ${
                  n <= (hover || rating)
                    ? 'fill-amber-400 text-amber-500'
                    : 'text-slate-300'
                }`}
              />
            </button>
          ))}
          {(hover || rating) > 0 && (
            <span className="ml-2 text-xs font-bold text-slate-700">
              {RATING_LABELS[hover || rating]}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="review-name"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            Name (Optional)
          </label>
          <input
            id="review-name"
            type="text"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder="Anonymous"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor="review-comment"
            className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500"
          >
            What Worked / What Was Confusing?
          </label>
          <textarea
            id="review-comment"
            rows={3}
            value={comment}
            maxLength={2000}
            onChange={(e) => setComment(e.target.value)}
            placeholder="The air-freight trade-off finally clicked in month 7..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      {error && <p className="text-xs font-bold text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
      >
        <Send className="h-4 w-4" />
        <span>{submitting ? 'Sending…' : 'Submit Review'}</span>
      </button>
    </form>
  );
};
