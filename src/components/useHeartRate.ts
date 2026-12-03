"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { parseHeartRate } from "@/lib/programming/heart-rate";

type BtChar = { value?: DataView; startNotifications: () => Promise<unknown>; addEventListener: (t: string, f: (e: Event) => void) => void };
type BtDevice = {
  name?: string;
  gatt?: { connected: boolean; connect: () => Promise<{ getPrimaryService: (s: string) => Promise<{ getCharacteristic: (c: string) => Promise<BtChar> }> }>; disconnect: () => void };
  addEventListener: (t: string, f: () => void) => void;
};

/** Bluetooth heart-rate strap (standard Heart Rate service). Chrome on Android / desktop only. */
export function useHeartRate() {
  const [bpm, setBpm] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "on">("idle");
  const [error, setError] = useState<string | null>(null);
  const dev = useRef<BtDevice | null>(null);
  const supported = typeof navigator !== "undefined" && "bluetooth" in navigator;

  const connect = useCallback(async () => {
    setError(null);
    setStatus("connecting");
    try {
      const bt = (navigator as unknown as { bluetooth: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth;
      const d = await bt.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      dev.current = d;
      d.addEventListener("gattserverdisconnected", () => {
        setBpm(null);
        setStatus("idle");
        setError("Heart-rate strap disconnected. Tap to reconnect.");
      });
      const server = await d.gatt!.connect();
      const svc = await server.getPrimaryService("heart_rate");
      const ch = await svc.getCharacteristic("heart_rate_measurement");
      ch.addEventListener("characteristicvaluechanged", (e) => {
        const v = (e.target as unknown as BtChar).value;
        if (v) setBpm(parseHeartRate(v));
      });
      await ch.startNotifications();
      setStatus("on");
    } catch (e) {
      setStatus("idle");
      const msg = e instanceof Error ? e.message : "";
      if (!/cancel/i.test(msg)) setError("Couldn't connect. Wet the strap, put it on and try again.");
    }
  }, []);

  useEffect(() => () => {
    try {
      if (dev.current?.gatt?.connected) dev.current.gatt.disconnect();
    } catch {
      /* already gone */
    }
  }, []);

  return { bpm, status, error, supported, connect };
}
