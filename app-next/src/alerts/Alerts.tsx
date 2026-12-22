import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { done } from '../hub/feel';
import { Note, Quiet, Room, Switch, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import type { ToolProps } from '../hub/registry';
import { ask, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { driver } from '../roxi/driver';
import { ALERTS as W } from '../words/shared';
import { count } from './health';
import { newsAreOn, setNews, type News } from './news';

/** "Avisos": what is new for the member, each leading to its screen, and whether the phone says it by itself. */
const MINUTE = 60_000;
const HOUR = 60;
const DAY = 24;

/** How long ago, as it is said. */
export function agoWords(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / MINUTE));
  if (minutes < 1) return 'ahora';
  if (minutes < HOUR) return `hace ${minutes} min`;
  const hours = Math.round(minutes / HOUR);
  if (hours < DAY) return hours === 1 ? 'hace una hora' : `hace ${hours} horas`;
  const days = Math.round(hours / DAY);
  return days === 1 ? 'ayer' : `hace ${days} días`;
}

export function Alerts({ onBack }: ToolProps) {
  const auth = useAuth();
  const { data, message, loading, reload } = useServer<{ unread: number; items: News[] }>(auth.status === 'signed_in' ? '/alerts' : null);
  const [on, setOn] = useState(newsAreOn);
  const [problem, setProblem] = useState<string | null>(null);
  const change = async (next: boolean) => {
    const now = await setNews(next);
    setOn(now);
    setProblem(next && !now ? W.denied : null);
    if (now) { count('alerts.on'); done(); }
  };
  const read = async (item: News) => {
    const reply = await ask<{ path: string | null }>('/alerts', { id: item.id });
    const path = (reply.ok ? reply.data.path : null) ?? item.path;
    if (!path) return reload();
    if (!driver.go(path)) await WebBrowser.openBrowserAsync(`${SERVER_URL}${path}`);
    reload();
  };
  const readAll = async () => { await ask('/alerts', { all: true }); reload(); };
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      <SignedIn>
        <Switch label={W.on} hint={W.onHint} value={on} onChange={(next) => void change(next)} />
        {problem ? <Note tone="warn">{problem}</Note> : null}
        {loading && !data ? <Waiting /> : null}
        {message && !data ? <Note tone="warn">{message}</Note> : null}
        {data && data.items.length === 0 ? <Note>{W.none}</Note> : null}
        <View>
          {data?.items.map((item) => (
            <Pressable key={item.id} accessibilityRole="button" onPress={() => void read(item)} style={({ pressed }) => [styles.row, pressed && kit.quietDown]}>
              <View style={[styles.mark, item.read && styles.markRead]} />
              <View style={kit.grow}>
                <Text style={[words.body, item.read && { color: ink.soft }]}>{item.title}</Text>
                {item.body ? <Text style={words.label} numberOfLines={2}>{item.body}</Text> : null}
                <Text style={words.label}>{[item.read ? '' : W.fresh, agoWords(item.at)].filter(Boolean).join(' · ')}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        {data && data.unread > 0 ? <Quiet label={W.readAll} icon="check" onPress={() => void readAll()} /> : null}
      </SignedIn>
    </Room>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  // A rule down the side, as a ribbon marks a page: gold while it is unread.
  mark: { width: 3, borderRadius: 2, backgroundColor: ink.gold },
  markRead: { backgroundColor: ink.line },
});
