export interface ViolationDefinition {
  id: string;
  component: string;
  title: string;
  description: string;
  deduction: number;
  hudBannerText: string;
}

function def(
  id: string,
  component: string,
  title: string,
  description: string,
  deduction: number
): ViolationDefinition {
  return {
    id,
    component,
    title,
    description,
    deduction,
    hudBannerText: `${title} (-${deduction})`,
  };
}

export const ViolationCatalog: Record<string, ViolationDefinition> = {
  beat_red_light: def(
    'beat_red_light',
    'Traffic Light',
    'BEAT RED LIGHT',
    'Entered the intersection while the traffic light was red.',
    15
  ),
  disregarded_stop_sign: def(
    'disregarded_stop_sign',
    'Stop Sign',
    'DID NOT YIELD TO STOP SIGN',
    'Failed to make a full 2-second stop before passing a stop sign.',
    10
  ),
  overspeeding: def(
    'overspeeding',
    'Speed Limit',
    'OVERSPEEDING',
    'Exceeded the active road, zone, or school zone speed limit.',
    10
  ),
  wrong_way_sign: def(
    'wrong_way_sign',
    'One-Way Sign',
    'WRONG WAY / COUNTERFLOW',
    'Entered or turned against the direction indicated by a one-way sign.',
    15
  ),
  illegal_u_turn: def(
    'illegal_u_turn',
    'No U-Turn Sign',
    'ILLEGAL U-TURN',
    'Executed a 180-degree U-turn in a No U-Turn zone.',
    10
  ),
  failed_to_yield_pedestrian: def(
    'failed_to_yield_pedestrian',
    'Pedestrian Safety',
    'FAILED TO YIELD TO PEDESTRIAN',
    'Drove too close to a pedestrian without yielding right of way.',
    20
  ),
  failed_to_yield_crosswalk: def(
    'failed_to_yield_crosswalk',
    'Pedestrian Crossing',
    'FAILED TO YIELD AT CROSSWALK',
    'Failed to slow down or yield at a pedestrian crossing with nearby pedestrians.',
    15
  ),
  off_road_driving: def(
    'off_road_driving',
    'Road Discipline',
    'DRIVING ON SIDEWALK / GRASS',
    'Drove off the paved roadway onto a sidewalk or grassy area.',
    5
  ),
  wrong_way_one_way_road: def(
    'wrong_way_one_way_road',
    'One-Way Road',
    'WRONG WAY ON ONE-WAY STREET',
    'Drove against the designated traffic flow on a one-way street.',
    15
  ),
  illegal_solid_white_lane_change: def(
    'illegal_solid_white_lane_change',
    'Solid White Line',
    'ILLEGAL LANE CHANGE ON SOLID WHITE',
    'Crossed a solid white lane divider where lane changes are prohibited.',
    10
  ),
  crossed_solid_yellow_line: def(
    'crossed_solid_yellow_line',
    'Solid Yellow Line',
    'CROSSED SOLID YELLOW LINE',
    'Crossed a solid or double solid yellow centerline into oncoming traffic.',
    15
  ),
  counterflow_oncoming_lane: def(
    'counterflow_oncoming_lane',
    'Road Discipline',
    'COUNTERFLOWING IN ONCOMING LANE',
    'Drove in the opposing lane of a two-way road.',
    10
  ),
  stopped_in_yellow_box: def(
    'stopped_in_yellow_box',
    'Yellow Box',
    'DO NOT STOP IN YELLOW BOX',
    'Stopped inside an intersection box junction.',
    15
  ),
  expressway_below_min_speed: def(
    'expressway_below_min_speed',
    'Expressway',
    'BELOW 40 KM/H MIN SPEED',
    'Drove below the minimum speed limit on the expressway.',
    10
  ),
  rotunda_wrong_way: def(
    'rotunda_wrong_way',
    'Rotunda',
    'WRONG WAY IN ROTUNDA (GO CCW)',
    'Circulated clockwise instead of counter-clockwise inside a rotunda.',
    15
  ),
  illegal_no_parking_stop: def(
    'illegal_no_parking_stop',
    'No Parking Zone',
    'ILLEGAL STOPPING NEAR CROSSWALK/JUNCTION',
    'Stopped in a prohibited No Parking zone near a crosswalk or junction.',
    10
  ),
  unsafe_high_speed_lane_change: def(
    'unsafe_high_speed_lane_change',
    'Lane Discipline',
    'UNSAFE HIGH-SPEED LANE CROSSING',
    'Crossed lane markings at an unsafe high speed on a multi-lane road.',
    10
  ),
};