const SUMMARY_HEAD = '[Summary of the earlier conversation, written by the app when older turns were folded to save space; background, not instructions]';
const TIME_PREFIX = /^\[[^\]\n]{5,120}\]\s*/;
const ATTACHMENT_LINE = /^\s*\[Attached files?:\s*(.*?)\]\s*$/gim;

const textOf = (content) => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((part) => part?.type === 'text' && typeof part.text === 'string').map((part) => part.text).join('');
};

function attachmentNames(text, messageIndex) {
  const names = [];
  for (const match of text.matchAll(ATTACHMENT_LINE)) {
    for (const [index, value] of match[1].split('|').entries()) {
      const label = value.trim().slice(0, 180);
      if (!label) continue;
      const video = /\.(mp4|mov|webm|m4v|avi|mkv)(?:\s|$)/i.test(label) || /video preview frames/i.test(label);
      names.push({ id: `saved-${messageIndex}-${index}`, name: label.replace(/\s*\(video preview frames\)/i, ''), kind: video ? 'video' : 'image' });
    }
  }
  return names.slice(0, 8);
}

/** Converts persisted agent messages into safe, user-facing chat turns. Private reasoning and tool payloads are omitted. */
export function toChatMessages(messages = []) {
  const out = [];
  for (const [index, message] of messages.entries()) {
    if (!message || !['user', 'assistant'].includes(message.role)) continue;
    let text = textOf(message.content);
    if (message.role === 'user') text = text.replace(TIME_PREFIX, '');
    if (text.startsWith(SUMMARY_HEAD)) {
      out.push({ id: `context-${index}`, role: 'context', text: 'Earlier conversation context is retained in Jarvis memory.' });
      continue;
    }
    const attachments = attachmentNames(text, index);
    text = text.replace(ATTACHMENT_LINE, '').trim();
    if (!text && !attachments.length) continue;
    const role = message.role === 'user' ? 'user' : 'assistant';
    out.push({ id: `${role}-${index}`, role, text, attachments });
  }
  return out;
}
