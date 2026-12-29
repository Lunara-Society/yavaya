import { createContext, useContext, useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import type { FilmExit } from '../market/useFilmBack';
import { DistrictCinema } from '../market/Mercadito';
import { santuarioId } from '../market/showcase';
import { sanctuaryHeight } from '../market/playback';
import { Interior } from './Interior';
import { Scroll } from './kit';

export const SanctuarySettings = createContext({
  available: false, autoplay: false, sound: false, toggleSound: (): void => {},
});

// This is the district's own cinema player. Its controls stay outside the
// picture, leaving the drone shot and Roxi's hand at the end unobstructed.
export function Santuario({ active, fadeExit }: { active: boolean; fadeExit: FilmExit }) {
  const { available, autoplay, sound, toggleSound } = useContext(SanctuarySettings);
  const { width, height, fontScale } = useWindowDimensions();
  const frame = sanctuaryHeight(width, height, fontScale);
  const scroll = useContext(Scroll);
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!scroll) return;
    const token = scroll.addListener(({value}) => setAway(value > frame + 36));
    return () => scroll.removeListener(token);
  }, [scroll, frame]);
  const visible = active && available && !away;
  return (
    <Interior district="santuario" motion={false}>
      <View style={{ height: frame + 54 }}>
        <DistrictCinema embedded fadeExit={fadeExit} id={santuarioId} autoStart={autoplay && visible}
          browsing={!visible} sound={sound} toggleSound={toggleSound} />
      </View>
    </Interior>
  );
}
