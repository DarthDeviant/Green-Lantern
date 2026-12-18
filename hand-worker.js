// Classic worker because MediaPipe's WASM bootstrap calls importScripts().
let detector,
  createCPU,
  accelerated = false;
async function initialize({ root, options, face }) {
  const { FilesetResolver, HandLandmarker, FaceLandmarker } = await import('./vision/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(root);
  const task = face ? FaceLandmarker : HandLandmarker;
  createCPU = () => task.createFromOptions(files, options);
  // Only accelerate where WebGL can run on hardware. Software WebGL
  // takes CPU time from the live camera and is slower than WASM SIMD.
  try {
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const software =
      info &&
      /swiftshader|software|llvmpipe|softpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    if (gl && !software && gl.getExtension('EXT_color_buffer_float')) {
      detector = await task.createFromOptions(files, {
        ...options,
        canvas,
        baseOptions: { ...options.baseOptions, delegate: 'GPU' },
      });
      accelerated = true;
      return;
    }
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {}
  detector = await createCPU();
}
onmessage = async ({ data }) => {
  try {
    if (data.root) {
      await initialize(data);
      postMessage({ ready: true, accelerated });
    } else {
      let result;
      try {
        result = detector.detectForVideo(data.bitmap, data.time);
      } catch (error) {
        if (!accelerated) throw error;
        // A driver can fail on its first real input or lose the GL context.
        accelerated = false;
        try {
          detector.close();
        } catch {}
        detector = await createCPU();
        result = detector.detectForVideo(data.bitmap, data.time);
      }
      const { landmarks, handedness, faceLandmarks } = result;
      if (data.transferFrame) {
        postMessage({ landmarks, handedness, frame: data.bitmap }, [data.bitmap]);
      } else postMessage({ landmarks, handedness, faceLandmarks });
    }
  } catch (error) {
    postMessage({ error: String(error) });
  } finally {
    data.bitmap?.close();
  }
};
