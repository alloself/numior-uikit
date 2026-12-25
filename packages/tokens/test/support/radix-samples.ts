import type { Scheme } from '../../scale/scale.types.ts';

export interface RadixSample {
  readonly base: string;
  readonly steps: string;
}

export const RADIX_SAMPLES: Readonly<Record<Scheme, readonly RadixSample[]>> = {
  light: [
    {
      base: '#4338ca',
      steps: '#fdfdff #f7f8ff #eef1ff #e2e8ff #d5ddff #c5ceff #afbaff #929efc #504fd4 #262769',
    },
    {
      base: '#166534',
      steps: '#fafefb #f5fbf6 #e5f7e9 #d5f2db #c3eacb #aedeb9 #92cea0 #6ab97f #2f7947 #23402b',
    },
    {
      base: '#b91c1c',
      steps: '#fffcfc #fff8f6 #feece9 #ffddd7 #ffcfc7 #fcbfb7 #f3aba2 #e99186 #cb322d #631b16',
    },
    {
      base: '#0ea5e9',
      steps: '#fafdff #f3fafe #e3f4ff #d2eeff #bfe5fe #a9d9f8 #8cc8ef #5ab2e6 #007aba #073953',
    },
    {
      base: '#c0ca33',
      steps: '#fcfdf8 #f9fcec #f2faba #eaf491 #e0ea6a #d2dc51 #c0ca33 #abb400 #737a00 #3c4001',
    },
    {
      base: '#64748b',
      steps: '#fcfdfe #f7f9fc #edf1f7 #e3e9f2 #d9e1ec #ced8e6 #bfcbdd #a6b7cf #58677e #202835',
    },
    {
      base: '#e8d5f0',
      steps: '#fefcfe #fbf8fc #f7eefa #f1e3f7 #e9d6f1 #dfc7e9 #cfb3db #b99dc4 #765d80 #402949',
    },
  ],
  dark: [
    {
      base: '#a5b4fc',
      steps: '#0e101a #141723 #1e2443 #272e5a #30386b #3a437a #454f8d #515da5 #a3b1f9 #dae0fa',
    },
    {
      base: '#86efac',
      steps: '#0c130e #101b14 #0e2d1a #033c1f #084a28 #145933 #1e6b40 #21814d #6bd493 #b6f7cb',
    },
    {
      base: '#fca5a5',
      steps: '#15100f #1c1615 #331a1b #441f20 #522728 #623334 #794344 #9f5859 #f59e9e #f6d7d7',
    },
    {
      base: '#7c5cff',
      steps: '#100f1e #161429 #251c50 #301f70 #3a2880 #44338f #513fa5 #634dc7 #afa7ff #deddff',
    },
    {
      base: '#e53935',
      steps: '#170f0e #201312 #3c120f #520d0c #631412 #74221e #8e322c #b7433b #ff9083 #ffd1cb',
    },
    {
      base: '#64748b',
      steps: '#0f1114 #17191d #1f232a #242b35 #2b333f #343d4a #414c5b #566579 #a7b6cb #e6ecf6',
    },
    {
      base: '#e8d5f0',
      steps: '#140f16 #1d1520 #2f1d36 #3c2545 #462e4f #523a5b #634b6d #7e6488 #c9add5 #ecd9f4',
    },
  ],
};
