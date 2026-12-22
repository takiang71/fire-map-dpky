import { registerRoot, Composition } from 'remotion';
import { Highlight, TOTAL, FPS } from './Highlight.jsx';
import { Cartoon, CTOTAL } from './Cartoon.jsx';

const Root = () => (
  <>
    <Composition id="Highlight" component={Highlight} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="Cartoon" component={Cartoon} durationInFrames={CTOTAL} fps={30} width={1920} height={1080} />
  </>
);
registerRoot(Root);
