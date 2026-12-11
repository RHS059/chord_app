// Preserve v1 browser data while moving every channel to thread-only posting.
const sampleReplyParent = {
  y1: 't2', m1: 't1', m2: 't1', m3: 't2', p1: 'p3', p2: 'p3',
};
const sampleTitles = { b1: 'Build preview notes', s1: 'Dusk palette references' };
const threadTitle = (message) => {
  const line = message.text.trim().split(/\r?\n/).find(Boolean) || 'Untitled thread';
  return line.length <= 80 ? line : line.slice(0, 79).trimEnd() + '…';
};
export function normalizeThreadChannels(data) {
  return {
    ...data,
    channels: data.channels.map((channel) => {
      if (channel.m.every(message => message.title)) return channel;
      const replies = new Map();
      const threads = new Map(channel.m.filter(m => m.title).map(m => [m.id, m]));
      for (const item of channel.m) {
        const parent = sampleReplyParent[item.id];
        if (!item.title && threads.has(parent)) {
          if (!replies.has(parent)) replies.set(parent, []);
          replies.get(parent).push(item);
        }
      }
      const m = channel.m.flatMap(item => {
        if (item.title) return [{...item, replies: [...(replies.get(item.id) || []), ...(item.replies || [])]}];
        if (threads.has(sampleReplyParent[item.id])) return [];
        return [{...item, title: sampleTitles[item.id] || threadTitle(item), status: 'Open', replies: []}];
      });
      return {...channel, m};
    })
  };
}
