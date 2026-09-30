//! Review-only reproduction for 034d57b. Prepared, not run in the review environment.
use macroquad::math::vec2;
use vector_range::{settings::Settings, sim::{Input, Simulation, FIXED_DT}};
#[test]
fn jumping_sprint_request_cannot_cancel_tactical_reload() {
    let cfg = Settings::default();
    let mut s = Simulation::new();
    s.player.ammo = 7;
    s.update(Input { reload: true, ..Input::default() }, &cfg, FIXED_DT);
    assert!(s.player.reload_left > 0.);
    s.update(Input { movement: vec2(0., 1.), sprint: true, jump: true, ..Input::default() }, &cfg, FIXED_DT);
    assert!(!s.player.sprinting);
    assert!(s.player.reload_left > 0., "ineligible jumping sprint canceled reload");
}
