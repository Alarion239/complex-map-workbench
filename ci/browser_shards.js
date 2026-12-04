'use strict';
// The browser suites (ci/browser.js) split into shards, each one CI job on GitHub's Linux machines of about 15 minutes
// (the measured times: ci/README.md). Every suite that runs is in exactly one shard: a suite listed in no shard (a new
// one) runs in the shard `new`, so none is left out; move it to a shard once its time
// is known. `node ci/browser_shards.js check` fails when a suite is listed twice, or is listed and excluded
// (ci/browser_suites.js EXCLUDED), or has no view in ci/suite_views.js (#620: steps or port); a listed
// file that does not exist is only reported.
//   node ci/browser_shards.js matrix [--only id,id]   the shard ids with at least one suite, as a JSON array
//   node ci/browser_shards.js list ID                  one shard's suites (and runs)
//   node ci/browser_shards.js check                    every suite in exactly one shard, and with a view
const fs = require('fs');
const path = require('path');

// (a suite's runs, SUITES[f].runs in ci/browser_suites.js, may go to different shards: 'file#label')
const SHARDS = [
  // (seconds of suite time on lavapipe, the fourth run of pull request #7; a job adds about a minute)
  { id: 'perp', suites: ['perp_cmd.js', 'fix163_cmd.js'] },                                                  // 447 + 233
  // (export_cmd.js and export_deform_cmd.js: the fifth run's times)
  { id: 'export-1', suites: ['export_cmd.js#1-3', 'export_cmd.js#user5', 'export_sheet_cmd.js', 'figure_wait_cmd.js'] },                                // 453 + 265
  // (#429: 4a was one 22-23 min job, the longest of a T3 run: its figures and its videos are two jobs)
  { id: 'export-2', suites: ['export_deform_cmd.js#video', 'export_tex_cmd.js', 'export_cmd.js#user5-deform-steps'] },
  { id: 'export-4', suites: ['export_deform_cmd.js#dialog', 'export_steps_cmd.js', 'export_glide_cmd.js', 'export_two_planes_cmd.js', 'export_two_planes_dialog_cmd.js', 'export_key_look_cmd.js', 'export_num_film_cmd.js'] },                                                       // + 222 + 10 (export_num_film: lavapipe, locally)
  { id: 'export-3', suites: ['export_deform_cmd.js#preview', 'figure_ticks_views_cmd.js', 'export_arrow_clear_cmd.js', 'steps_figure_points_cmd.js'] },                               // 571 + 167 + 121 (steps_figure_points: lavapipe, locally)
  // (480 + 295, with meetnear_coincide and between: 5 + 23)
  { id: 'constructions', suites: ['constr_cmd.js', 'touch_cmd.js', 'meetnear_coincide_cmd.js', 'between_cmd.js'] },
  { id: 'deform', suites: ['deform_range_cmd.js', 'deform_nat_cmd.js', 'deform_range_gl_cmd.js', 'deform_dirichlet_cmd.js'] },   // 340 + 292 + 114 + 22 + 24 + about 30
  { id: 'sound', suites: ['sound_cmd.js', 'sound_v152_cmd.js', 'seasong_cmd.js', 'steps_sound_name_cmd.js', 'sound_steps_cmd.js', 'phone_sound_bar_cmd.js'] },   // 214 + 104 + 98; sound_steps_cmd about 180 locally (SwiftShader)
  { id: 'tour', suites: ['tour_cmd.js', 'guide_probe_keys_cmd.js', 'tour_titles_cmd.js', 'tour_chapters_cmd.js', 'tour_lane_cmd.js', 'guide_nav_cmd.js', 'example_params_cmd.js', 'example_cauchy_cmd.js', 'tour_auto_cmd.js', 'tour_tasks_cmd.js', 'tour_lit_cmd.js', 'tour_perf_cmd.js', 'tour_words_390_cmd.js'] },        // 235 + 312 + 135 + 50
  { id: 'tour-phone', suites: ['tour_phone_cmd.js', 'tour_skip_hover_cmd.js', 'phone_fwell_cmd.js', 'v15_merge_cmd.js', 'v151_cmd.js', 'tour_it360_cmd.js', 'phone_ctx_resize_cmd.js'] },                   // 552 + 16 + 44; phone_ctx_resize about 140 s (lavapipe, locally)
  { id: 'tour-audit-phone', suites: ['tour_audit_cmd.js#phone', 'example_lane_cut_cmd.js', 'example_blurb_title_cmd.js', 'example_blurb_first_cmd.js'] },               // 557
  { id: 'tour-audit-desktop', suites: ['tour_audit_cmd.js#desktop'] },                                      // 612
  // ([#465] raw TeX on screen, a language a run)
  { id: 'raw-tex', suites: ['raw_tex_cmd.js#en', 'raw_tex_cmd.js#ru', 'raw_tex_cmd.js#it'] },
  { id: 'i18n', suites: ['i18n_cmd.js', 'phone_plane_cmd.js#lang', 'sum_budget_note_cmd.js', 'sum_runout_cmd.js', 'sum_terms_cmd.js'] },   // 334 + 112 + 21 + 41 + 30 + 60 (sum_budget_note, sum_runout, sum_terms: lavapipe, locally)
  { id: 'i18n-desktop', suites: ['i18n_walk_steps_cmd.js#1440'] },                                                // 509 (lavapipe, locally)
  { id: 'i18n-phone', suites: ['i18n_walk_steps_cmd.js#390-dark', 'phone_tall_bar_keys_cmd.js', 'phone_chip_room_cmd.js'] },                 // 549 + 254 + 190 (lavapipe, locally)
  { id: 'phone-swap-1', suites: ['phone_toast_chain_cmd.js', 'steps_toast_ctx_cmd.js', 'phone_toast_lines_cmd.js', 'phone_toast_sheet_cmd.js', 'phone_toast_dialog_cmd.js', 'phone_toast_lane_cmd.js', 'steps_link_cover_cmd.js'] },   // 379 + 326 + 37; phone_toast_dialog about 7 s, phone_toast_lane about 220 s (lavapipe, locally)
  { id: 'phone-swap-2', suites: ['phone_plane_cmd.js#sheet', 'phone_plane_cmd.js#rotate', 'phone_focus_margin_cmd.js', 'phone_legend_clear_cmd.js', 'phone_legend_keys_cmd.js', 'phone_legend_open_cmd.js', 'phone_keys_room_cmd.js', 'steps_phone_stack_cmd.js', 'steps_keys_order_cmd.js', 'phone_shape_fields_cmd.js', 'stack_key_whole_cmd.js', 'stack_key_slice_cmd.js', 'phone_legend_fit_cmd.js'] },   // 333 + 242 + 205 + 129 + 175 + 59 (phone_keys_room, stack_key_whole and stack_key_slice: lavapipe, locally)
  { id: 'phone-swap-3', suites: ['phone_plane_cmd.js#urlbar', 'phone_corner_note_cmd.js', 'phone_plane_cmd.js#tablet', 'phone_landscape_cmd.js', 'phone_sheets_cmd.js', 'phone_sheet_target_cmd.js', 'phone_edit_head_cmd.js', 'phone_classic_gone_cmd.js', 'phone_ctx_shown_cmd.js'] },   // 227 + 256 + 197 + 39 + 60 (phone_plane urlbar and tablet, as timed locally)
  { id: 'formulas', suites: ['split_cmd.js', 'fix152_cmd.js', 'v15_planemenu_cmd.js', 'v15_pan_load_cmd.js', 'warm_bar_cmd.js', 'dh_cmd.js', 'split_deform_cmd.js', 'steps_split_remap_cmd.js', 'inspector_parse_hint_cmd.js', 'steps_split_all_cmd.js', 'steps_carry_exact_cmd.js#chains', 'steps_all_key_cmd.js', 'steps_split_history_cmd.js', 'steps_all_exact_cmd.js', 'steps_all_regions_cmd.js', 'steps_all_globe_cmd.js', 'steps_glide_labels_cmd.js'] },     // 287 + 113 + 30 + 75 + 70 + 126 (steps_carry_exact#chains: lavapipe, locally)
  { id: 'images', suites: ['globe_release_cmd.js', 'curves_cmd.js', 'curves_target_cmd.js', 'curves_outline_off_cmd.js', 'curves_target_legend_cmd.js', 'curves_target_areas_cmd.js', 'p3_accept_steps_cmd.js', 'p3bfix_cmd.js', 'p3b_accept_cmd.js', 'morphfig_cmd.js', 'line_slice_cmd.js', 'sv_globe_draw_cmd.js', 'sv_construct_plane_cmd.js', 'curves_areas_guard_cmd.js', 'sv_globe_edit_cmd.js', 'sv_globe_stage_shape_cmd.js', 'shape_stroke_cmd.js', 'sv_all_sheets_cmd.js', 'steps_seams_cmd.js'] },   // 226 (curves: 294 in the steps view and 226 in the classic view, with the target suite beside it) + 176 + 47 + 31 + 52
  // (the steps view's suites in four parts, balanced by the hosted suite times: views-2 as one job took 52 to 62
  // minutes, the longest job of every run that selects it, and is two jobs of about 26 now, #2111, cut where the suite order
  // balances it: views-2 up to steps_sphere_cayley_cmd.js, views-2b after it. A new suite goes in the lighter of the two)
  { id: 'views-1', suites: ['steps_empty_cmd.js', 'p3_review_cmd.js', 'chip_clamp_cmd.js', 'v15_params_cmd.js', 'zpfix_cmd.js', 'overlay_ghost_cmd.js', 'steps_head_cmd.js', 'tour_planes_cmd.js', 'example_try_sv_cmd.js', 'example_try_keys_cmd.js', 'sv_curve_menu_cmd.js', 'steps_carry_exact_cmd.js#inregion', 'steps_carry_exact_cmd.js#far', 'steps_fill_points_cmd.js', 'sv_globe_net_cmd.js', 'steps_ru_keys_cmd.js', 'steps_sheet_dedupe_cmd.js', 'steps_link_wait_cmd.js', 'steps_rim_inverse_cmd.js', 'zeta_logk_cmd.js', 'steps_land_plaster_cmd.js', 'steps_carry_exact_cmd.js#glide', 'steps_carry_exact_cmd.js#planes', 'label_controls_cmd.js', 'steps_paused_cut_cmd.js', 'steps_judge_rational_cmd.js', 'nudge_target_cmd.js', 'steps_land_sheets_far_cmd.js', 'steps_globe_export_cmd.js'] },   // 992 + 55 (steps_land_sheets_far, lavapipe, locally) + 82 (steps_globe_export, lavapipe, locally)
  { id: 'views-2', suites: ['steps_chain_cmd.js', 'sv_cut_drag_both_cmd.js', 'steps_play_cmd.js', 'steps_play_camera_cmd.js', 'steps_rest_camera_cmd.js', 'kbd_nav_cmd.js', 'toasts_515_cmd.js', 'steps_parked_pan_cmd.js', 'steps_labels_cmd.js', 'steps_curves_cmd.js', 'steps_paths_cmd.js', 'steps_paths_caption_cmd.js', 'steps_glide_cost_cmd.js', 'steps_keeptime_cmd.js', 'newt_member0_cmd.js', 'newt_poly_order_cmd.js', 'steps_idle_forced_cmd.js', 'steps_choice_held_cmd.js', 'steps_sm_standin_cmd.js', 'steps_glstatus_cmd.js', 'steps_glide_inverse_cmd.js', 'steps_glide_far_cover_cmd.js', 'steps_glide_linkhold_cmd.js', 'steps_glide_strokes_cmd.js', 'steps_sphere_glide_cmd.js', 'sv_cut_curve_cmd.js', 'steps_land_glide_sheets_cmd.js', 'steps_glide_cut_cmd.js', 'steps_sheets_readback_cmd.js', 'steps_sphere_carry_cmd.js', 'steps_sphere_cayley_cmd.js', 'glsl_tie_order_cmd.js', 'glsl_carry_layers_cmd.js', 'steps_glide_sheets_cmd.js', 'steps_glide_mesh_wait_cmd.js', 'steps_line_standin_cmd.js', 'srcview_clip_cmd.js', 'steps_land_cracks_cmd.js', 'steps_land_glide_copies_cmd.js', 'steps_land_sheets_prestart_cmd.js', 'steps_glide_tile_cmd.js', 'steps_glide_morph_cmd.js', 'steps_glide_plots_keep_cmd.js', 'steps_glide_sheet_seams_cmd.js', 'steps_tile_press_cmd.js', 'steps_glide_rev_cmd.js', 'steps_glide_bands_walk_cmd.js', 'steps_glide_src_cmd.js', 'steps_glide_preimage_cmd.js', 'steps_glide_tie_arrive_cmd.js', 'steps_glide_front_stop_cmd.js', 'steps_glide_one_walk_cmd.js', 'steps_glide_peel_cmd.js', 'steps_glide_front_sheet_cmd.js'] },   // 1551 s measured for the first 28 suites, + 50 for steps_land_cracks and 43 for steps_glide_morph (lavapipe, locally); glsl_tie_order, steps_glide_sheets, steps_glide_mesh_wait, steps_line_standin, srcview_clip: not yet timed; steps_land_sheets_prestart about 13 s, steps_tile_press about 36 s, steps_choice_held about 46 s (lavapipe, locally); steps_glide_peel about 31 s at dpr 1; steps_glide_front_sheet about 150 s
  { id: 'views-2b', suites: ['steps_sphere_look_cmd.js', 'steps_sphere_cut_cmd.js', 'steps_sphere_rest_cmd.js', 'sv_cut_curve_sphere_cmd.js', 'sv_cut_ring_dash_cmd.js', 'steps_glide_later_cmd.js', 'steps_glide_outline_cmd.js', 'steps_glide_blend_cmd.js', 'sv_land_sin_sheets_cmd.js', 'steps_walk_cmd.js', 'steps_linkhold_chain_cmd.js', 'sv_cut_keeps_view_cmd.js', 'steps_land_footprint_fig_cmd.js', 'steps_paths_sphere_cmd.js', 'steps_paths_sphere_fig_cmd.js', 'steps_glide_mask_carry_cmd.js', 'steps_late_links_cmd.js', 'steps_sphere_marks_cmd.js', 'steps_glide_mask_later_cmd.js', 'steps_globe_key_cmd.js', 'steps_bare_status_cmd.js', 'steps_parked_repeat_cmd.js', 'steps_parked_repeat_catalog_cmd.js', 'steps_glide_hatch_cmd.js', 'steps_glide_rest_paint_cmd.js', 'steps_zeta_member0_cmd.js', 'steps_glide_open_dash_cmd.js', 'steps_glide_cut_dash_cmd.js', 'series_limit_cmd.js', 'steps_glide_exterior_cmd.js', 'steps_bottcher_axis_cmd.js', 'steps_pullback_speck_cmd.js', 'steps_dh_stop_cmd.js', 'views_busy_cmd.js', 'steps_parked_repeat_refusal_cmd.js', 'steps_rept_outline_cmd.js', 'steps_rept_rim_cmd.js', 'steps_sphere_depth_cmd.js', 'steps_globe_paths_still_cmd.js', 'steps_paths_pan_keep_cmd.js', 'steps_rept_busy_cmd.js', 'steps_glide_hold_standin_cmd.js', 'steps_glide_depart_cmd.js', 'glsl_zoom_closed_cmd.js', 'steps_glide_rim_speck_cmd.js', 'steps_glide_speck_cmd.js', 'glsl_gzoom_seam_cmd.js', 'steps_glide_zeta_shards_cmd.js'] },   // 1605 s measured for the first 27 suites: 14 + 6 + 7 + 11 + 14 + 33 + 137 + 9 + 21 + 10 + 6 + 7 + 41 + 13 + 14 + 82 + 640 + 23 + 360 + 5 + 14 + 7 + 5 + 74 + 5 + 5 + 42 (series_limit); not yet timed: steps_glide_exterior, steps_bottcher_axis, steps_pullback_speck, steps_dh_stop, views_busy; steps_glide_rim_speck 12 s; steps_glide_speck 155 s; glsl_gzoom_seam not yet timed
  { id: 'views-3', suites: ['steps_glide_colour_cmd.js', 'steps_inspector_cmd.js', 'steps_orthogonal_listen_cmd.js', 'steps_view_cmd.js', 'steps_fchip_cmd.js', 'poly_verts_cmd.js', 'mode_chips_cmd.js', 'zp_cmd.js', 'sphere_light_cmd.js', 'steps_names_cmd.js', 'compile_pill_cmd.js', 'steps_land_caption_cmd.js', 'steps_width_cmd.js', 'steps_long_549_cmd.js', 'regions_phase_cmd.js', 'steps_order_cmd.js', 'steps_repeat_cmd.js', 'steps_land_glide_cmd.js', 'steps_land_3d_cmd.js', 'steps_land_inregions_cmd.js', 'steps_glide_black_cmd.js', 'steps_land_chrome_cmd.js', 'steps_land_sheets_h_cmd.js', 'steps_land_head_cmd.js', 'steps_land_poles_cmd.js', 'steps_land_specks_cmd.js', 'steps_land_far_cmd.js', 'steps_strip_layout_cmd.js', 'steps_land_cover_cmd.js', 'steps_plane_key_cmd.js', 'steps_foot_note_order_cmd.js', 'steps_cauchy_cmd.js', 'steps_inregions_pending_cmd.js', 'font_late_cmd.js', 'steps_cauchy_parts_cmd.js', 'steps_land_footprint_cmd.js', 'steps_phone_key_cmd.js', 'steps_glide_label_cmd.js', 'steps_land_box_cmd.js', 'steps_canvas_stack_cmd.js', 'steps_link_mesh_cmd.js', 'steps_link_dead_keys_cmd.js', 'steps_ddz_glide_cmd.js', 'steps_cauchy_carry_cmd.js', 'pre_more_said_cmd.js', 'steps_ddz_rest_cmd.js', 'steps_headpop_keys_cmd.js', 'steps_headpop_place_cmd.js', 'steps_headpop_relayout_cmd.js', 'steps_zp_paths_cmd.js', 'steps_legend_glyph_cmd.js', 'steps_layout_483_cmd.js', 'steps_display_inline_cmd.js', 'steps_ddz_glide_cut_cmd.js', 'steps_land_sing_cmd.js', 'example_roots_sv_cmd.js', 'steps_land_lscale_cmd.js', 'steps_pull_off_cmd.js', 'head_press_cmd.js', 'steps_point_names_cmd.js', 'figure_point_names_cmd.js', 'floor_pick_cmd.js', 'steps_readout_card_cmd.js', 'steps_ddz_glide_after_cmd.js', 'steps_lookdown_cmd.js', 'steps_lookdown_phone_cmd.js', 'steps_negpow_glide_cmd.js', 'steps_negpow_complex_cmd.js', 'steps_stack_levels_cmd.js', 'steps_stack_tubes_cmd.js', 'steps_stack_cases_cmd.js', 'steps_stack_links_cmd.js', 'steps_stack_pick_cmd.js', 'steps_stack_surface_cmd.js', 'steps_stack_phone_cmd.js', 'steps_clip_window_cmd.js', 'steps_stack_chain_cmd.js', 'steps_land_pick_cmd.js', 'steps_stack_edit_cmd.js', 'steps_key_caption_cmd.js', 'steps_land_chord_cmd.js', 'steps_land_opacity_cmd.js', 'steps_seg_thumb_cmd.js', 'steps_land_rf_edge_cmd.js', 'steps_glide_strip_cmd.js', 'steps_land_far_copies_cmd.js'] },   // 990 + 240 (steps_cauchy_carry's hold legs from four previous styles: about 330 s in all, lavapipe, locally) + 50 (steps_seg_thumb, lavapipe, locally) + 50 (steps_land_opacity's refined carried frame: about 100 s in all, lavapipe, locally) + 2 + 2 (steps_headpop_place, steps_headpop_relayout) + 46 (steps_zp_paths) + 22 (steps_legend_glyph) + 42 (steps_layout_483) + 62 (steps_display_inline, all lavapipe, locally) + 64 (steps_land_far_copies, lavapipe, locally)
  { id: 'exact', suites: ['steps_glide_look_cmd.js#exact', 'p5_accept_cmd.js', 'link_standin_cmd.js', 'svready_cmd.js', 'steps_glide_negpow_cmd.js', 'svplay_gate_cmd.js', 'steps_glide_closed_cmd.js', 'steps_glide_warm_cmd.js', 'globe_standin_cmd.js', 'chain_discard_cmd.js', 'land_standin_cmd.js', 'land_carry_standin_cmd.js', 'steps_hold_readout_cmd.js', 'land_sheets_standin_cmd.js', 'steps_ahead_cmd.js', 'steps_stack_ahead_cmd.js', 'steps_ahead_ring_cmd.js', 'steps_ahead_plan_cmd.js', 'steps_ahead_cap_cmd.js', 'steps_ahead_probe_cmd.js', 'steps_wait_say_cmd.js', 'steps_mesh_end_cmd.js', 'svready_inverse_cmd.js', 'steps_wait_unknown_cmd.js', 'svplay_gate_parts_cmd.js', 'steps_repeat_glide_cmd.js', 'steps_land_warm_cmd.js', 'steps_glide_half_cmd.js', 'steps_glide_arrive_cmd.js', 'steps_ahead_exact_cmd.js', 'steps_glide_first_cmd.js', 'steps_tiles_unit_line_cmd.js', 'steps_stage_lines_cmd.js', 'steps_glide_trig_first_cmd.js', 'steps_glide_cut_line_cmd.js', 'steps_glide_far_members_cmd.js', 'typed_links_cmd.js'] },                                   // 543 + 24 + about 110 (steps_glide_look#exact's two Everywhere cases, the partial sum and the recurrence, about 60; steps_repeat_glide about 30; steps_land_warm about 20; typed_links about 215: lavapipe, locally); steps_glide_half about 27 s (lavapipe, locally); steps_stage_lines about 11 s (lavapipe, locally); steps_glide_trig_first about 35 s (lavapipe, locally); steps_glide_first about 95 s (lavapipe, locally); steps_glide_cut_line about 22 s (lavapipe, locally); steps_glide_far_members about 35 s (lavapipe, locally)
  // (the ux165_* suites; the times are from one CI run)
  { id: 'ux165-1', suites: ['ux165_learn_cmd.js', 'ux165_learn_first_run_cmd.js', 'ux165_learn_sound_cmd.js', 'ux165_rail_cmd.js', 'd1_replace_cmd.js', 'steps_integrate_cmd.js', 'steps_numbers_cmd.js', 'steps_examples_cmd.js', 'steps_temp_inspector_cmd.js'] },            // 210 + 169 + 195 + 116
  { id: 'ux165-2', suites: ['ux165_phone_cmd.js', 'ux165_plane_cmd.js', 'key_popup_cmd.js', 'key_tip_cmd.js', 'head_key_keys_cmd.js', 'ux165_merge_cmd.js', 'ux165_fix_cmd.js', 'phone_ctx_tex_cmd.js', 'phone_ctx_slide_cmd.js', 'phone_palette_cmd.js', 'phone_export_steps_cmd.js', 'phone_chip_words_cmd.js', 'phone_toast_said_cmd.js'] },   // 149 (ux165_phone and ux165_phone_classic together) + 108 + 130 (key_popup) + 70 + 63 (it threw) + 115 (phone_toast_said: lavapipe, locally)
  // (the smoke suite: every tier that runs browser suites runs it too, ci/impact.js; 34 s locally)
  // (#470: the layout checks; en 376 points in 11 min on SwiftShader in a sandbox, both views; ru and it 3 sizes each)
  { id: 'layout-1', suites: ['layout_invariants_cmd.js#en', 'layout_rows_cmd.js', 'layout_ground_cmd.js'] },
  { id: 'layout-2', suites: ['layout_invariants_cmd.js#ru', 'layout_invariants_cmd.js#it'] },
  { id: 'smoke', suites: ['smoke_cmd.js', 'p9b_no_right_pane_cmd.js'] },
  // (the browser suites no area shard lists, in three parts of about 8 minutes each, balanced by their hosted suite times)
  { id: 'misc-1', suites: ['phase_key_cmd.js', 'complex_point_cmd.js', 'a11y_axe_cmd.js', 'steps_colour_pick_cmd.js', 'steps_colour_parity_cmd.js', 'steps_drawplane_cmd.js', 'steps_opacity_cmd.js', 'steps_opacity_mesh_cmd.js', 'steps_glide_ends_layers_cmd.js', 'steps_glide_ring_cut_cmd.js', 'steps_glide_ring_tie_cmd.js', 'steps_glide_back_tie_cmd.js', 'steps_mesh_tie_cmd.js', 'steps_mesh_tie_newt_cmd.js', 'steps_key_snap_cmd.js', 'steps_tie_status_cmd.js', 'steps_exact_saved_false_cmd.js', 'field_settle_cmd.js', 'complex_lang_export_cmd.js', 'example_try_events_cmd.js', 'repeat_settle_cmd.js', 'top_bar_focus_cmd.js', 'steps_rail_fit_cmd.js', 'pin_view_cmd.js', 'steps_stage_handles_cmd.js', 'steps_regions_note_cmd.js', 'steps_sheet_grid_cmd.js', 'int_pop_touch_cmd.js', 'steps_glide_polar_share_cmd.js', 'steps_glide_grid_pieces_cmd.js'] },
  { id: 'misc-2', suites: ['steps_glide_look_cmd.js#dpr1', 'steps_glide_look_cmd.js#dpr2', 'cauchy_residue_cmd.js', 'export_fit_cmd.js', 'steps_listen_cmd.js', 'sv_globe_mask_cmd.js', 'land_release_cmd.js', 'steps_readout_cmd.js', 'steps_why_cmd.js', 'repeat_cmd.js', 'tour_words_cmd.js', 'phone_fmap_cmd.js', 'mj_ranges_cmd.js', 'param_planes_cmd.js', 'steps_carry_cmd.js', 'kit_seed_cmd.js', 'steps_region_centre_cmd.js', 'kit_load_wait_cmd.js', 'kit_load_cmd.js', 'hooks_before_init_cmd.js', 'kit_settled_faces_cmd.js', 'kit_ev_timeout_cmd.js', 'export_hint_room_cmd.js'] },
  { id: 'misc-3', suites: ['steps_cut_read_cmd.js', 'sv_state_cmd.js', 'steps_statekeys_cmd.js', 'steps_keys_frame_cmd.js', 'steps_dcgrid_cmd.js', 'steps_link_migrate_cmd.js', 'steps_link_roundtrip_cmd.js', 'phase_style_cmd.js', 'custom_show_cmd.js', 'example_try_repeat_cmd.js', 'complex_params_cmd.js', 'steps_arrows_cmd.js', 'menu_buttons_expanded_cmd.js', 'menu_item_names_cmd.js', 'settings_theme_menu_cmd.js', 'steps_menu_expanded_cmd.js', 'readout_touch_cmd.js', 'phone_hint_globe_cmd.js', 'steps_seg_focus_cmd.js', 'steps_shapekeys_cmd.js', 'series_edit_cmd.js', 'series_params_cmd.js', 'stage_shapes_cmd.js', 'shape_rows_cmd.js', 'offline_cmd.js', 'steps_chipname_cmd.js', 'kit_settled_cmd.js', 'kit_ev_cmd.js', 'steps_classic_fixture_cmd.js', 'kit_fault_cmd.js', 'kit_nav_cmd.js', 'kit_nav_cause_cmd.js', 'kit_reloaded_cmd.js', 'reload_wait_cmd.js', 'kit_adopted_cmd.js', 'kit_example_names_cmd.js', 'kit_go_link_cmd.js', 'gl_uniform_units_cmd.js', 'ruler_corner_cmd.js', 'example_integral_phone_cmd.js', 'steps_ctx_keys_cmd.js', 'led_a11y_cmd.js', 'tooltip_place_cmd.js', 'phone_legend_said_cmd.js', 'steps_pullback_layer_cmd.js', 'steps_pullback_mask_cmd.js', 'steps_head_glide_cmd.js', 'steps_note_rail_cmd.js', 'canvas_plane_names_cmd.js', 'kit_prepared_cmd.js', 'glchain_slot_cap_cmd.js', 'steps_refused_seam_cmd.js', 'gl_scratch_sweep_cmd.js', 'gl_uniform_redundant_cmd.js'] },
  // (#1365: the NEWT ops' bit-for-bit readback, about 20 minutes on lavapipe in all and up to 27 on a hosted runner, against the
  // daemon's 30 for a suite: two shards of its two runs, the series' places, then the other scenes'; no area lists them, so they
  // run in the full gate and when the suite itself changes; ci/newt_ab.js runs it on two builds to compare them)
  { id: 'newt-ab', suites: ['newt_ab_cmd.js#plain'] },   // 630
  { id: 'newt-ab-2', suites: ['newt_ab_cmd.js#others'] },   // 356 + 65 + 70 + 73
  { id: 'new', rest: true, suites: [], what: 'every suite not listed in another shard' }];

const ROOT = path.join(__dirname, '..');
const fileOf = (e) => e.split('#')[0];
function runnable() {
  const { EXCLUDED } = require('./browser_suites');
  return fs.readdirSync(path.join(ROOT, 'test')).filter((f) => /_cmd\.js$/.test(f) && !EXCLUDED[f]).sort();
}
// the entries ('file' or 'file#label') of shard id, of the given runnable suites (default: test/*_cmd.js less the
// excluded)
function suitesOf(id, suites = runnable()) {
  const s = SHARDS.find((x) => x.id === id);
  if (!s) throw new Error(`no browser shard ${id}: ${SHARDS.map((x) => x.id).join(', ')}`);
  if (!s.rest) return s.suites.filter((e) => suites.includes(fileOf(e)));
  const listed = new Set(SHARDS.flatMap((x) => x.suites.map(fileOf)));
  return suites.filter((f) => !listed.has(f));
}
function check() {
  const { EXCLUDED, SUITES } = require('./browser_suites');
  const bad = [], gone = [], seen = new Map();
  const files = new Set(fs.readdirSync(path.join(ROOT, 'test')));
  for (const s of SHARDS) for (const e of s.suites) {
    const [f, label] = e.split('#');
    const labels = ((SUITES[f] && SUITES[f].runs) || [{}]).map((r) => r.label);
    for (const k of label ? [e, f] : [f, ...labels.filter(Boolean).map((l) => `${f}#${l}`)]) if (seen.has(k)) bad.push(`${e}: in ${seen.get(k)} and ${s.id}`);
    seen.set(e, s.id);
    if (EXCLUDED[f]) bad.push(`${e}: in ${s.id} and excluded (${EXCLUDED[f]})`);
    if (label && !labels.includes(label)) bad.push(`${e}: ${f} has no run ${label} (ci/browser_suites.js)`);
    if (!files.has(f)) gone.push(`${e} (${s.id})`);
  }
  // a suite listed by its runs has every run in a shard
  for (const f of new Set([...seen.keys()].filter((e) => e.includes('#')).map(fileOf))) {
    for (const r of (SUITES[f] && SUITES[f].runs) || []) if (!seen.has(`${f}#${r.label}`)) bad.push(`${f}#${r.label}: in no shard`);
  }
  // (#620) every runnable suite says which view it tests (ci/suite_views.js)
  bad.push(...require('./suite_views').checkViews(runnable()));
  return { bad, gone };
}

if (require.main === module) {
  const [cmd, a1] = process.argv.slice(2);
  const i = process.argv.indexOf('--only');
  const only = i > 0 ? process.argv[i + 1].split(',').map((s) => s.trim()).filter(Boolean) : null;
  if (cmd === 'check') {
    const { bad, gone } = check();
    if (gone.length) console.log(`listed in a shard but not in test/ (ignored): ${gone.join(', ')}`);
    if (bad.length) { console.error('browser suites not in exactly one shard (ci/browser_shards.js), or with no view (ci/suite_views.js):\n  ' + bad.join('\n  ')); process.exit(1); }
    const n = runnable().length, rest = suitesOf(SHARDS.find((s) => s.rest).id);
    console.log(`every one of ${n} browser suites is in exactly one of ${SHARDS.length} shards${rest.length ? `; in the catch-all shard: ${rest.join(', ')}` : ''}`);
  } else if (cmd === 'list') {
    console.log(suitesOf(a1).join('\n'));
  } else if (cmd === 'matrix') {
    console.log(JSON.stringify(SHARDS.filter((s) => (!only || only.includes(s.id)) && suitesOf(s.id).length).map((s) => s.id)));
  } else { console.error('usage: node ci/browser_shards.js matrix|list ID|check'); process.exit(2); }
}
module.exports = { SHARDS, suitesOf, check };
