/* The YouTube walkthroughs shown on a step or collectible set. YouTube serves the video and its three stills, taken a
   quarter, a half and three quarters of the way in. */
import videosData from './data/videos.json' with {type: 'json'};

export interface WalkthroughVideo {
  id: string;
  /** the channel */
  by: string;
  seconds: number;
  /** what it covers, when a step has several */
  label?: string;
}
export type StillNumber = 1 | 2 | 3;

const VIDEOS = videosData.videos as Record<string, WalkthroughVideo[]>;
/** every card set shares the one video of all cards */
export const videosFor = (stepOrSetId: string): WalkthroughVideo[] =>
  VIDEOS[stepOrSetId.startsWith('cards-') ? 'cards' : stepOrSetId] ?? [];

export const stillUrl = (video: WalkthroughVideo, still: StillNumber) =>
  `https://i.ytimg.com/vi/${video.id}/maxres${still}.jpg`;
export const secondsAtStill = (video: WalkthroughVideo, still: StillNumber) => Math.floor((video.seconds * still) / 4);
/** 461 → "7:41", 12657 → "3:30:57" */
export function clockTime(seconds: number) {
  const [hours, minutes, rest] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return hours ? `${hours}:${twoDigits(minutes)}:${twoDigits(rest)}` : `${minutes}:${twoDigits(rest)}`;
}
