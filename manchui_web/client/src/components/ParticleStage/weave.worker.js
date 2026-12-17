import { weaveDancer, weaveThing } from "./weave";

self.onmessage = async ({ data: { id, what, job } }) => {
  try {
    const done = await (what === "dancer" ? weaveDancer : weaveThing)(job);
    const buffers = [done.place, done.facing, done.start, ...Object.values(done.mesh)].map((part) => part.buffer);
    self.postMessage({ id, done }, buffers);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
