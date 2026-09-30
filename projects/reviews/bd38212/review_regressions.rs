//! Review-only regressions for bd38212. Production files are untouched.
//! Prepared from static review; NOT compiled or executed in the review environment.
//! In an isolated checkout, copy to tests/review_regressions.rs and run:
//! cargo test --locked --test review_regressions -- --nocapture
use macroquad::math::{vec2, vec3};
use vector_range::{settings::Settings, sim::{Aabb, Block, Input, Simulation, FIXED_DT}};

#[test]
fn blocked_stand_up_does_not_cancel_tactical_reload() {
    let cfg = Settings::default();
    let mut s = Simulation::new();
    s.player.position = vec3(10., 0., -4.); // Existing crouch-only tunnel.
    s.player.crouched = true;
    s.player.eye_height = 1.016;
    s.player.eye_from = 1.016;
    s.player.ammo = 7;
    s.update(Input { crouch: true, reload: true, ..Input::default() }, &cfg, FIXED_DT);
    assert!(s.player.reload_left > 0.);
    s.update(Input { movement: vec2(0., 1.), sprint: true, ..Input::default() }, &cfg, FIXED_DT);
    assert!(s.player.crouched, "fixture should prevent standing");
    assert!(!s.player.sprinting, "blocked standing is not an eligible sprint");
    assert!(s.player.reload_left > 0., "ineligible sprint canceled tactical reload");
}

#[test]
fn native_f32_accumulator_matches_30_60_144_fps_after_ten_seconds() {
    fn native_ticks(fps: usize) -> usize {
        let frame_dt: f32 = 1. / fps as f32;
        let mut accumulator: f32 = 0.;
        let mut count = 0;
        for _ in 0..fps * 10 {
            accumulator += frame_dt;
            while accumulator >= FIXED_DT {
                count += 1;
                accumulator -= FIXED_DT;
            }
        }
        count
    }
    for fps in [30, 60, 144] {
        assert_eq!(native_ticks(fps), 1200, "native loop dropped a tick at {fps} FPS");
    }
}

#[test]
fn air_entry_from_sprint_edge_preserves_takeoff_momentum() {
    let cfg = Settings::default();
    let mut s = Simulation::new();
    s.blocks.clear();
    s.ramps.clear();
    // A ledge one meter above the ground, ending at z=0. The floor remains below.
    s.blocks.push(Block { bounds: Aabb::from_center(vec3(0., -0.25, 0.), vec3(20., 0.5, 20.)), kind: 0 });
    s.blocks.push(Block { bounds: Aabb::from_center(vec3(0., 0.5, 2.), vec3(8., 1., 4.)), kind: 2 });
    s.player.position = vec3(0., 1., -0.35);
    s.player.velocity = vec3(0., 0., -cfg.sprint_speed);
    s.player.sprinting = true;
    s.update(Input { sprint: true, movement: vec2(0., 1.), ..Input::default() }, &cfg, FIXED_DT);
    assert!(!s.player.grounded, "fixture should leave the ledge");
    let takeoff_speed = s.player.speed();
    s.update(Input::default(), &cfg, FIXED_DT);
    assert!((s.player.speed() - takeoff_speed).abs() < 0.001,
        "walking off a ledge clamped {} m/s takeoff to {} m/s", takeoff_speed, s.player.speed());
}

#[test]
fn recoil_does_not_flip_horizontal_look_at_pitch_limit() {
    let cfg = Settings::default();
    let mut s = Simulation::new();
    s.player.pitch = 1.48; // Same base-look clamp as the native input adapter.
    let horizontal_forward = vec3(s.player.yaw.cos(), 0., s.player.yaw.sin());
    for _ in 0..120 {
        s.update(Input { fire: true, ..Input::default() }, &cfg, FIXED_DT);
        assert!(s.player.direction().dot(horizontal_forward) >= 0.,
            "recoil crossed camera zenith and reversed horizontal look");
    }
}

#[test]
fn steep_ramp_is_solid_to_an_airborne_landing() {
    let cfg = Settings::default();
    let mut s = Simulation::new();
    s.player.position = vec3(-8., 2., -18.5);
    s.player.grounded = false;
    let r = s.ramps.iter().find(|r| r.slope() > 1.001).copied().unwrap();
    for _ in 0..120 {
        s.update(Input::default(), &cfg, FIXED_DT);
        if let Some(surface) = r.surface(s.player.position.x, s.player.position.z) {
            assert!(s.player.position.y + 0.0254 >= surface,
                "fell inside solid 50-degree wedge: feet {:?}, surface {surface}", s.player.position);
        }
    }
}
