import { registerRoot, Composition } from 'remotion';
import { Highlight, TOTAL, FPS } from './Highlight.jsx';
import { Cartoon, CTOTAL } from './Cartoon.jsx';

import { TUT } from "./Tutorial.jsx";
import { FIELD } from "./Field.jsx";

const Root = () => (
  <>
    <Composition id="Highlight" component={Highlight} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="Cartoon" component={Cartoon} durationInFrames={CTOTAL} fps={30} width={1920} height={1080} />
    {[...TUT, ...FIELD].map(t => <Composition key={t.id} id={t.id} component={t.C} durationInFrames={t.len} fps={30} width={1920} height={1080} />)}
  </>
);
registerRoot(Root);
