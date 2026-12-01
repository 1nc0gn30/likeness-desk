/**
 * Transcript export for Likeness Desk dialogue history.
 * Browser: <script src="transcript_export.js"></script> exposes window.LikenessTranscript.
 * Node: require('./public/transcript_export.js') returns the same API.
 * Roles: 'me' = the Double speaking, 'them' = the human interlocutor.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.LikenessTranscript = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_ENTRIES = 200;
  var MAX_TEXT_LEN = 2000;

  function cell(text) {
    var s = String(text == null ? '' : text);
    s = s.replace(/\\/g, '\\\\').replace(/\r\n/g, ' ').replace(/\n/g, ' ');
    s = s.replace(/\|/g, '/');
    return s.length > MAX_TEXT_LEN ? s.slice(0, MAX_TEXT_LEN) + '…' : s.trim();
  }

  function speakerName(role) {
    if (role === 'me') return 'Double';
    if (role === 'them') return 'You';
    return 'Unknown';
  }

  function formatTranscriptMarkdown(entries, title) {
    if (!Array.isArray(entries)) {
      throw new Error('formatTranscriptMarkdown requires an array of {role, text} entries');
    }
    var lines = ['# ' + (title || 'Likeness Desk Transcript'), ''];
    var kept = 0;
    for (var i = 0; i < entries.length && kept < MAX_ENTRIES; i++) {
      var e = entries[i];
      if (!e || typeof e !== 'object' || typeof e.text !== 'string') continue;
      var text = e.text.replace(/\s+/g, ' ').trim();
      if (!text) continue;
      lines.push('**' + speakerName(e.role) + ':** ' + cell(text));
      lines.push('');
      kept++;
    }
    if (kept === 0) {
      throw new Error('formatTranscriptMarkdown found no speakable lines');
    }
    lines.push('Generated locally by Likeness Desk — zero egress.');
    lines.push('');
    return lines.join('\n');
  }

  return {
    MAX_ENTRIES: MAX_ENTRIES,
    formatTranscriptMarkdown: formatTranscriptMarkdown,
    speakerName: speakerName
  };
});
