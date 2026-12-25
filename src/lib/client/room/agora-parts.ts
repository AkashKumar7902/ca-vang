// Agora Signaling refuses a message above 32 KB (32,768 bytes of UTF-8,
// customType included; error -11010), and a room state can be larger. Longer
// texts are cut into numbered parts here and put together again on the other side.
//
// A part is "<message id>|<index>|<count>|<piece of text>". The piece is not
// wrapped in JSON, because escaping quotes would make it grow past the limit.

/** Bytes of text per part; the rest of the 32,768 is room for the header. */
export const MAX_PART_BYTES = 32_000;
/** About 2 MB. More than that is not a room state, so it is refused on both sides. */
export const MAX_PARTS = 64;
/** Senders send one message at a time, so an older unfinished one has lost a part. */
const MAX_UNFINISHED = 2;

const HEADER = /^([A-Za-z0-9-]{1,40})\|(\d{1,3})\|(\d{1,3})\|/;

function utf8Bytes(char: string): number {
  const code = char.codePointAt(0)!;
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
}

/** Throws RangeError when the text needs more than MAX_PARTS parts. */
export function splitMessage(id: string, text: string, maxBytes = MAX_PART_BYTES): string[] {
  const pieces: string[] = [];
  let start = 0;
  let at = 0;
  let bytes = 0;
  // By code point, so a letter or an emoji is never cut in half.
  for (const char of text) {
    const size = utf8Bytes(char);
    if (bytes + size > maxBytes && at > start) {
      pieces.push(text.slice(start, at));
      start = at;
      bytes = 0;
    }
    bytes += size;
    at += char.length;
  }
  pieces.push(text.slice(start));
  if (pieces.length > MAX_PARTS) throw new RangeError(`The message needs ${pieces.length} parts; ${MAX_PARTS} is the most.`);
  return pieces.map((piece, index) => `${id}|${index}|${pieces.length}|${piece}`);
}

interface Unfinished {
  pieces: (string | undefined)[];
  missing: number;
}

export class Reassembler {
  private readonly bySender = new Map<string, Map<string, Unfinished>>();

  /** The whole text once its last missing part is in, else null. A lost part costs only its own message. */
  add(sender: string, part: string): string | null {
    const header = HEADER.exec(part);
    if (!header) return null;
    const [head, id] = header;
    const index = Number(header[2]);
    const count = Number(header[3]);
    if (count < 1 || count > MAX_PARTS || index >= count) return null;
    const piece = part.slice(head.length);
    if (count === 1) return piece;

    let messages = this.bySender.get(sender);
    if (!messages) this.bySender.set(sender, (messages = new Map()));
    let message = messages.get(id);
    if (!message) {
      message = { pieces: new Array<string | undefined>(count).fill(undefined), missing: count };
      messages.set(id, message);
      if (messages.size > MAX_UNFINISHED) messages.delete(messages.keys().next().value!);
    }
    if (message.pieces.length !== count || message.pieces[index] !== undefined) return null;
    message.pieces[index] = piece;
    message.missing -= 1;
    if (message.missing > 0) return null;
    messages.delete(id);
    return message.pieces.join("");
  }

  forget(sender: string): void {
    this.bySender.delete(sender);
  }
}
