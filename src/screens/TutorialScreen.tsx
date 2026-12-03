import { useState } from 'react';
import {
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

interface TutorialSlide {
  section?: string;
  title: string;
  imageSource?: number;
  description?: string;
  action: string;
  penalty?: string;
  score?: string;
  law?: string;
  isTitle?: boolean;
}

const TUTORIAL_SLIDES: TutorialSlide[] = [
  {
    title: 'SIGNS, SIGNALS\nAND MARKINGS',
    action: 'Use the buttons at the bottom of the screen to move between slides.',
    isTitle: true,
  },
  {
    section: 'TRAFFIC SIGNS & ROAD MARKINGS VIOLATIONS',
    title: 'Regulatory Signs',
    description:
      'Stop, Yield, No Entry, turn restrictions, No U-turn, No Overtaking, and Directional signs regulate what drivers may do.',
    action:
      'Follow the sign. Stop fully where required, obey turn and entry restrictions, and yield when directed.',
    penalty: 'PHP 1,000 for disregarding traffic signs.',
    score: '-15 pts: Stop / No Entry; -10 pts: Turn / Yield signs.',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNS & ROAD MARKINGS VIOLATIONS',
    title: 'Parking & Obstruction Signs',
    description:
      'No Parking, No Stopping, and No Waiting restrictions apply. Do not block intersections, driveways, or fire hydrants (within 4 m).',
    action:
      'Park only where permitted. Keep intersections, driveways, and fire hydrants clear.',
    penalty: 'PHP 1,000, plus applicable LGU / MMDA towing and clamping fees.',
    score: '-5 pts.',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNS & ROAD MARKINGS VIOLATIONS',
    title: 'Speed Limit Signs',
    description:
      'Follow the posted limit. Default guidelines list 80 km/h on open highways, 30-40 km/h in cities, and 20 km/h at intersections.',
    action:
      'Stay within the posted limit and slow further when road, traffic, or weather conditions require it.',
    penalty: 'PHP 1,000, or PHP 2,000-10,000 for reckless driving.',
    score: '-10 pts: 1–20 km/h over; -25 pts: more than 20 km/h over.',
    law: 'RA 4136 Sec. 35 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNS & ROAD MARKINGS VIOLATIONS',
    title: 'Pavement Markings',
    description:
      'Examples include solid white or double yellow lines, yellow boxes, and pedestrian lanes.',
    action:
      'Do not cross restricted lines, stop in a yellow box, or block a pedestrian lane. Do not overtake across double yellow lines.',
    penalty: 'PHP 1,000 (DTS); PHP 2,000+ for overtaking on double yellow.',
    score: '-5 pts: Solid white / yellow box; -15 pts: Double yellow line.',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNS & ROAD MARKINGS VIOLATIONS',
    title: 'Warning & Informative Signs',
    description:
      'These include sharp curve, pedestrian or school zone, PWD crossing, road work, and destination signs.',
    action:
      'Notice and follow warnings. Slow down near hazards and yield to pedestrians, especially at school zones and crossings.',
    penalty: 'Advisory; PHP 1,000+ if failure to heed causes a hazard or violation.',
    score: '-10 pts: Failing to yield at a pedestrian / school zone.',
    law: 'DPWH Standards / RA 4136',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Steady Red Light',
    description: 'A steady red signal requires a complete stop.',
    action:
      'Stop behind the stop line or crosswalk. Turn right on red only when a sign permits it, and only after stopping fully.',
    penalty:
      'Disregarding signal lights is penalized as disregarding traffic signs (PHP 1,000).',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Flashing Red Light',
    description: 'A flashing red signal must be treated like a STOP sign.',
    action:
      'Stop fully, yield to cross traffic and pedestrians, then proceed when it is safe.',
    penalty:
      'Disregarding signal lights is penalized as disregarding traffic signs (PHP 1,000).',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Steady Yellow Light',
    description: 'A steady yellow light warns that the signal is changing to red.',
    action: 'Slow down and prepare to stop. Do not speed up to beat the light.',
    penalty:
      'Disregarding signal lights is penalized as disregarding traffic signs (PHP 1,000).',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Flashing Yellow Light',
    description: 'A flashing yellow light means proceed with caution.',
    action:
      'Slow down and check all directions before entering or crossing the intersection.',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Steady / Flashing Green Light',
    description: 'A green signal permits movement when the intersection is clear.',
    action:
      'Proceed only when safe. Yield to pedestrians and vehicles still clearing the intersection.',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Green Arrow',
    description:
      "An illuminated green arrow provides a protected turn in the arrow's direction while oncoming traffic is held on red.",
    action:
      "Turn only in the arrow's direction. Check that the way is clear of pedestrians and obstacles.",
    law: 'RA 4136 / LTO JAO 2014-01',
  },
  {
    section: 'TRAFFIC SIGNAL LIGHTS & ARROW SIGNALS',
    title: 'Red / Flashing Yellow Arrow',
    description:
      'A red arrow means the turn is not allowed. A flashing yellow arrow allows a turn only after yielding.',
    action:
      'Do not turn on a red arrow. On a flashing yellow arrow, yield to oncoming traffic and pedestrians before turning.',
    law: 'RA 4136 / LTO JAO 2014-01',
  },
];

export function TutorialScreen({ onFinish }: { onFinish: () => void }) {
  const [page, setPage] = useState(0);
  const slide = TUTORIAL_SLIDES[page];
  const isLast = page === TUTORIAL_SLIDES.length - 1;

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.topTitle}>TRAFFIC RULES TUTORIAL</Text>
        <Text style={styles.counter}>
          {page + 1} / {TUTORIAL_SLIDES.length}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          {slide.section ? (
            <Text style={styles.section}>{slide.section}</Text>
          ) : (
            <Text style={styles.section}>ROAD AND TRAFFIC RULES</Text>
          )}

          <Text style={[styles.title, slide.isTitle && styles.heroTitle]}>
            {slide.title}
          </Text>

          {slide.imageSource ? (
            <Image source={slide.imageSource} style={styles.slideImg} resizeMode="contain" />
          ) : null}

          {slide.description ? (
            <Text style={styles.desc}>{slide.description}</Text>
          ) : null}

          <View style={styles.actionBox}>
            <Text style={styles.actionText}>{slide.action}</Text>
          </View>

          {slide.penalty ? (
            <Text style={styles.metaLine}>Fine / penalty: {slide.penalty}</Text>
          ) : null}
          {slide.score ? (
            <Text style={styles.metaLine}>Simulation score: {slide.score}</Text>
          ) : null}
          {slide.law ? (
            <Text style={styles.lawLine}>Reference: {slide.law}</Text>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.navRow}>
        <TouchableOpacity
          style={[styles.navBtn, page === 0 && styles.navDisabled]}
          disabled={page === 0}
          onPress={() => setPage((p) => Math.max(0, p - 1))}
        >
          <Text style={styles.navText}>← Previous slide</Text>
        </TouchableOpacity>

        {isLast ? (
          <TouchableOpacity style={styles.finishBtn} onPress={onFinish}>
            <Text style={styles.finishText}>✓ Finished</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.navBtn}
            onPress={() => setPage((p) => Math.min(TUTORIAL_SLIDES.length - 1, p + 1))}
          >
            <Text style={styles.navText}>Next slide →</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#14212B', paddingTop: 14 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  topTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  counter: { color: '#CBD5E1', fontSize: 15, fontWeight: '700' },
  body: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#102A45',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#42B7F5',
  },
  section: {
    color: '#8CDBFF',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  title: { color: '#F2F8FF', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  heroTitle: { fontSize: 30, lineHeight: 38, marginVertical: 14 },
  slideImg: { width: '100%', height: 180, marginTop: 12, borderRadius: 12 },
  desc: { color: '#E0ECF7', fontSize: 14, textAlign: 'center', marginTop: 12, lineHeight: 20 },
  actionBox: {
    backgroundColor: '#173B5A',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#3E83B1',
  },
  actionText: { color: '#F0F7FF', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  metaLine: { color: '#FFD3C7', fontSize: 12, marginTop: 8, lineHeight: 17 },
  lawLine: { color: '#9FB8CC', fontSize: 11, fontStyle: 'italic', marginTop: 8, textAlign: 'center' },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  navBtn: {
    backgroundColor: '#34576B',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  navDisabled: { opacity: 0.35 },
  navText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  finishBtn: {
    backgroundColor: '#2EAD67',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  finishText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
});