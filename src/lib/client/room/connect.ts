"use client";
// Joins and leaves the room with the component's life; shared by both sides.
import { useEffect, useState } from "react";
import type { RoomMember, RoomMessage } from "@/lib/types";
import type { RoomTransport } from "./transport";

export interface Side {
  receive(msg: RoomMessage): void;
  peers?(memberIds: string[]): void;
  /** Runs before joining; returns its clean-up. */
  begin(send: (msg: RoomMessage) => void): () => void;
  /** The network is up. */
  joined(): void;
}

export interface Connection {
  connected: boolean;
  /** Why the room could not be joined, or null. */
  joinError: string | null;
}

const APART: Connection = { connected: false, joinError: null };

/** `side` must keep its identity between renders (useMemo). */
export function useConnection(roomId: string, transport: RoomTransport | null, member: RoomMember, side: Side): Connection {
  const [connection, setConnection] = useState<Connection>(APART);
  const { id, name, role } = member;

  useEffect(() => {
    if (!transport) return;
    let here = true;
    const end = side.begin((msg) => transport.send(msg));
    const offMessage = transport.onMessage(side.receive);
    const offPeers = side.peers ? transport.onPeers?.(side.peers) : undefined;
    const sayBye = () => transport.send({ t: "bye", memberId: id });
    window.addEventListener("pagehide", sayBye);
    transport.join(roomId, { id, name, role }).then(
      () => {
        if (!here) return;
        setConnection({ connected: true, joinError: null });
        side.joined();
      },
      (cause: unknown) => {
        if (here) setConnection({ connected: false, joinError: cause instanceof Error ? cause.message : "Could not join." });
      },
    );
    return () => {
      here = false;
      window.removeEventListener("pagehide", sayBye);
      sayBye();
      offMessage();
      offPeers?.();
      end();
      void transport.leave().catch(() => {});
      setConnection(APART);
    };
  }, [roomId, transport, id, name, role, side]);

  return connection;
}
