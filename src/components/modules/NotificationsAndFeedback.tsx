import React, { useState } from 'react';
import { Bell, Check, Star } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { StatusText } from '../ui/Primitives';

export const NotificationsAndFeedback: React.FC<{ mode: 'notifications' | 'feedback' }> = ({ mode }) => {
  const {
    currentUser,
    notifications,
    markNotificationRead,
    navigateTo,
    feedbackList,
    submitTenantFeedback,
  } = useApp();

  const [prefs, setPrefs] = useState({
    inApp: true,
    email: true,
    sms: true,
    whatsapp: false,
  });

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  if (mode === 'notifications') {
    const myNotes = notifications.filter((n) => n.roles.includes(currentUser.role));

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">Notifications & Delivery Channels</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            In-app, Email, SMS, and WhatsApp Business UI preferences · App alerts do not replace statutory legal notices
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 flex flex-wrap items-center gap-4 text-xs">
          <span className="font-semibold text-[#17283F]">Channels:</span>
          {(['inApp', 'email', 'sms', 'whatsapp'] as const).map((ch) => (
            <label key={ch} className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={prefs[ch]}
                onChange={() => setPrefs({ ...prefs, [ch]: !prefs[ch] })}
                className="rounded border-[#E5EAF0]"
              />
              <span className="capitalize">{ch === 'inApp' ? 'In-App' : ch === 'whatsapp' ? 'WhatsApp Business (Approved)' : ch.toUpperCase()}</span>
            </label>
          ))}
        </div>

        <div className="space-y-3">
          {myNotes.map((n) => (
            <div
              key={n.id}
              className={`bg-white border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                n.read ? 'border-[#E5EAF0] opacity-80' : 'border-[#142B49]/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span className="font-bold text-[#17283F]">{n.title}</span>
                  <StatusText status={n.priority} />
                </div>
                <p className="text-[#68778B]">{n.description}</p>
                <div className="text-[11px] text-[#68778B]">
                  {n.date} · {n.category} · {n.relatedEntity}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    navigateTo(n.targetModule);
                  }}
                  className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                >
                  Open Module
                </button>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="p-1.5 border border-[#E5EAF0] rounded-lg text-[#68778B] hover:text-[#17283F]"
                    aria-label="Mark read"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-display font-bold text-[#17283F]">Verified Tenancy Feedback</h2>
        <p className="text-xs text-[#68778B] mt-0.5">
          Only verified tenants tied to active or completed tenancies may submit moderated reviews
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!comment.trim()) return;
          submitTenantFeedback({
            tenantId: currentUser.tenantId ?? 'TEN-001',
            tenantName: currentUser.name,
            propertyId: 'QAT-PROP-001',
            tenancyRef: 'DEMO-QAT-LSE-2026-001',
            overallRating: rating,
            categories: {
              propertyCondition: rating,
              cleanliness: rating,
              amenities: rating,
              maintenanceResponse: rating,
              ownerCommunication: rating,
            },
            comment: comment.trim(),
          });
          setComment('');
        }}
        className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs"
      >
        <div className="font-bold text-sm text-[#17283F]">Submit Tenancy Experience Review</div>
        <div className="flex items-center gap-2">
          <span>Overall Rating:</span>
          {[1, 2, 3, 4, 5].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setRating(num)}
              className={`p-1.5 rounded-lg border ${
                rating >= num ? 'border-[#C5A46D] text-[#C5A46D]' : 'border-[#E5EAF0] text-[#68778B]'
              }`}
            >
              <Star className={`w-4 h-4 ${rating >= num ? 'fill-[#C5A46D]' : ''}`} />
            </button>
          ))}
        </div>
        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share feedback on property condition, maintenance response, or communication..."
          className="w-full px-3.5 py-2 border border-[#E5EAF0] rounded-xl"
        />
        <button type="submit" className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl">
          Submit for Moderation
        </button>
      </form>

      <div className="space-y-3">
        {feedbackList.map((fb) => (
          <div key={fb.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#17283F]">{fb.tenantName} · {fb.propertyId}</span>
              <StatusText status={fb.moderationStatus} />
            </div>
            <p className="text-[#68778B]">{fb.comment}</p>
            <div className="text-[11px] text-[#68778B]">
              Rating: {fb.overallRating}/5.0 · Ref: {fb.tenancyRef} · {fb.date}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
