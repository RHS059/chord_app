"""IEEE-f32 arithmetic reproduction of main.rs's accumulator, not Rust execution."""
import numpy as np
fixed_dt = np.float32(1 / 120)
for fps in (30, 60, 75, 120, 144, 240):
    accumulator = np.float32(0)
    ticks = 0
    for _ in range(fps * 10):
        accumulator = np.float32(accumulator + np.float32(1 / fps))
        while accumulator >= fixed_dt:
            ticks += 1
            accumulator = np.float32(accumulator - fixed_dt)
    print(f'{fps} FPS: {ticks} ticks; residual={accumulator:.10f}s')
