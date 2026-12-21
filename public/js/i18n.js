// ============================================================
// WebDND — Internationalization (i18n) Module
// English (Default) & Turkish Language Support
// ============================================================

(function () {
  'use strict';

  const STORAGE_KEY = 'dnd_language';
  const DEFAULT_LANG = 'en';

  const translations = {
    en: {
      // General / Common
      app_title: 'DnD Desktop',
      login: 'Log In',
      back: 'Back',
      cancel: 'Cancel',
      close: 'Close',
      save: 'Save',
      saved: 'Saved',
      apply: 'Apply',
      delete: 'Delete',
      edit: 'Edit',
      create: 'Create',
      select: 'Select',
      refresh: 'Refresh',
      clear: 'Clear',
      search: 'Search',
      active: 'Active',
      connecting: 'Connecting...',
      connected: 'Connected!',
      turn: 'Turn',
      round: 'Round',
      character: 'Character',
      loading: 'Loading...',
      total: 'Total: ',
      copied_to_clipboard: 'URL Copied to Clipboard!',
      url_copy_manual: 'Copy the URL manually:',
      url_copy_failed: 'Could not copy: ',

      // Page Titles
      page_title_login: 'DnD Desktop - Login',
      page_title_game: 'DnD Desktop - Game',
      page_title_gallery: 'System Gallery - DnD Desktop',

      // Login Screen
      dm_login: 'DM Login',
      player_login: 'Player Login',
      select_profile: 'Select Profile',
      loading_profiles: 'Loading profiles...',
      no_profiles_found: 'No profiles found.',
      fetch_profiles_error: 'Failed to fetch profiles!',
      select_character: 'Select Your Character',
      loading_characters: 'Loading characters...',
      no_characters_for_profile: 'No characters found for this profile. Please create a new one.',
      create_new_character: 'Create New Character',
      create_character: 'Create Character',
      char_name_label: 'Character Name:',
      max_hp_label: 'Maximum HP:',
      avatar_url_label: 'Avatar URL (Optional):',
      create_and_continue: 'Create and Continue',
      alert_select_profile: 'Please select a profile first!',
      alert_name_empty: 'Character name cannot be empty!',
      alert_char_error: 'Error creating character: ',
      saving_progress: 'Saving...',
      unnamed_user: 'Unnamed User',

      // Gallery Screen
      gallery_saved_images: 'Saved Images',
      search_image_placeholder: 'Search by image name...',
      loading_images: 'Loading images...',
      error_loading_images: 'Error loading images!',
      no_images_yet: 'No images added yet.',
      unnamed_image: 'Unnamed',

      // Map Drawing Toolbar
      draw_toolbar_title: 'Drawing & Shape Tools',
      tool_pan: 'Pan',
      tool_pan_title: 'Hand Tool / Pan (H) — Move freely around the map',
      tool_pen_title: 'Freehand Pen (P)',
      tool_line_title: 'Straight Line (L)',
      tool_arrow_title: 'Direction Arrow (A) — Movement/Target indicator',
      tool_rect_title: 'Rectangle (R)',
      tool_circle_title: 'Circle (C)',
      tool_eraser_title: 'Eraser (E) — Erase drawings',
      tool_settings_title: 'Toggle Settings',
      draw_thickness_label: 'Thickness:',
      size_thin: 'Thin',
      size_medium: 'Medium',
      size_thick: 'Thick',
      size_very_thick: 'Very Thick',
      precise_size_title: 'Precise Size Adjustment (2px - 100px)',
      draw_color_label: 'Color:',
      color_red: 'Red',
      color_blue: 'Blue',
      color_green: 'Green',
      color_yellow: 'Yellow',
      color_purple: 'Purple',
      color_white: 'White',
      color_black: 'Black',
      color_custom_title: 'Custom Color Selection',
      draw_fill_label: 'Fill',
      draw_fill_title: 'Fill shapes with semi-transparent color',
      draw_undo: '↩️ Undo',
      draw_undo_title: 'Undo (Ctrl+Z)',
      draw_clear: '🗑️ Clear All',
      draw_clear_title: 'Clear All Drawings on Map',
      draw_clear_mine: '🗑️ Clear',
      draw_clear_mine_title: 'Clear My Drawings',
      draw_cleared_toast: '🗑️ All map drawings cleared.',
      draw_restored_toast: '↩️ Drawings restored successfully.',
      draw_empty_toast: 'No drawings on the map to clear.',
      confirm_clear_mine: 'Are you sure you want to clear your drawings?',
      confirm_clear_all: 'Are you sure you want to clear ALL drawings on the map?',

      // Zoom Controls
      zoom_in_title: 'Zoom In (Wheel Forward / +)',
      zoom_reset_title: 'Default Size (100%) — Click to reset',
      zoom_out_title: 'Zoom Out (Wheel Backward / -)',
      zoom_fit_title: 'Fit Map to Screen (F)',

      // Combat Bar & Hotbar
      combat_round_display: 'Round {n}',
      combat_round_title: 'Current Round',
      combat_status_title: '✨ Status Effects Panel',
      combat_prev_title: 'Previous Turn',
      combat_next_title: 'Next Turn (N)',
      combat_reroll_title: 'Reroll Initiative',
      combat_close_title: 'Close Combat Mode',
      combat_mode_btn: 'Combat Mode',
      combat_mode_btn_title: 'Toggle Combat Mode (Shortcut: Shift+C)',
      combat_btn_active: 'Active',
      hotbar_portrait_title: 'Active Turn Character',
      hotbar_active_turn: '⚔️ Active Turn',
      hotbar_open_panel: 'Attack Panel',
      open_attack_panel: 'Attack Panel',
      modal_close_title: 'Close',
      hotbar_open_panel_title: '⚔️ Open / Focus Attack Panel',
      combat_started_log: '⚔️ Combat Mode Started! Initiative dice rolled.',
      combat_ended_log: '🏳️ Combat Mode Ended.',
      combat_strict_rules_title: 'Rules Mode: Strict Rules (Click -> Free Mode)',
      res_action_label: 'Action',
      res_bonus_label: 'Bonus',
      res_reaction_label: 'Reaction',
      res_movement_label: 'Move',
      btn_end_turn: 'End Turn',
      btn_end_turn_title: 'End current turn',
      btn_reset_turn_title: 'Refresh all turn resources for selected token',
      btn_dm_drag_mode_title: 'Toggle whether DM token dragging consumes movement budget',
      btn_strict_rules_toggle_title: 'Toggle strict action & movement limits for the table',
      common_actions_heading: 'Common',
      ae_section_title: '⚡ Turn Economy & Extra Attacks',
      ae_max_actions_label: 'Actions:',
      ae_max_bonus_actions_label: 'Bonus:',
      ae_max_reactions_label: 'Reactions:',
      ae_extra_attacks_label: 'Extra Attacks:',
      ae_cunning_action_label: 'Cunning Action (Dash / Disengage / Hide → Bonus Action)',
      atk_cost_label: 'Action Cost:',
      atk_cost_action: '🟢 Action',
      atk_cost_bonus: '🟠 Bonus Action',
      atk_cost_reaction: '🟣 Reaction',
      atk_cost_free: '⚪ Free Action',

      // Area Damage (AoE)
      aoe_floating_btn: 'Area Damage',
      aoe_floating_btn_title: '💥 Area Damage (AoE) — Select circular area on map to deal mass damage',
      aoe_modal_title: '💥 Apply Area Damage (AoE)',
      aoe_radius_info: 'Selected Area Radius: {r} px (~{feet} ft)',
      aoe_targets_count: '{count} Targets Covered',
      aoe_targets_section: 'Affected Targets:',
      aoe_exempt_hint: '(Uncheck to exempt)',
      aoe_damage_input_label: 'Damage Amount to Apply:',
      aoe_damage_placeholder: 'e.g.: 25',
      aoe_reselect_btn: '🔄 Reselect',
      aoe_submit_btn: '🔥 Apply Damage',
      aoe_combat_only_warning: '⚠️ Area damage can only be used when Combat Mode is active.',
      aoe_mode_hint: '🎯 Area Damage Mode: Click and drag from center to set radius. [Cancel: ESC]',
      aoe_no_targets_alert: 'At least one target must be selected to apply damage.',
      aoe_damage_done_log: '💥 Area Damage Applied: {dmg} damage dealt to {count} targets.',

      // Control Panel
      control_panel_title: 'Control Panel',
      mode_gunes: '☀️ Sun',
      mode_gunes_title: 'Sun Mode (Default Experience)',
      mode_kenan: '🌑 Kenan',
      mode_kenan_title: 'Kenan Mode (Darkness System & Turn Info)',
      kenan_turn_idle: 'When combat mode starts, details of the active warrior appear here.',
      status_label: 'Status:',
      logs_waiting: 'Waiting for room...',
      dm_login_log: 'Logged in as Dungeon Master.',
      player_login_log: 'Logged in as {name}.',
      player_joined_log: '{name} joined the room.',
      player_disconnected_log: '{name} disconnected.',
      map_saved_manual: 'Map saved manually.',
      dice_rolled_log: '<span style="font-weight: bold;">{name}</span> rolled d{sides}: <strong>{result}</strong>',
      dice_rolled_crit_success: '<span style="font-weight: bold;">{name}</span> rolled d20: <strong style="color: #2ecc71;">20 (Critical Success!)</strong>',
      dice_rolled_crit_fail: '<span style="font-weight: bold;">{name}</span> rolled d20: <strong style="color: #e74c3c;">1 (Critical Failure!)</strong>',

      // DM Tools
      dm_tools_title: 'DM Tools',
      dm_toggle_combat_title: 'Toggle Combat Mode',
      dm_status_toolbox_title: 'Status Effects and Creator',
      dm_batch_assign_title: 'Batch Assign Attacks to Map Tokens',
      dm_save_map_btn: 'Save Map',
      dm_open_gallery_btn: 'Open Gallery',
      dm_create_token_summary: 'Create New Token & Presets',
      token_preset_title: '📜 Saved Presets',
      token_preset_count: '{n} Presets',
      token_preset_select_opt: '— Select Preset (Auto-fill) —',
      token_preset_del_title: 'Delete Selected Preset from Database',
      token_name_label: 'Token / Marker Name:',
      token_name_placeholder: 'e.g.: Goblin Archer or G',
      token_img_label: 'Token Image URL (Optional):',
      token_img_placeholder: 'Enter URL or drag an image...',
      token_color_label: 'Color:',
      token_type_label: 'Token / Entity Type:',
      entity_creature: '👤 Living Creature / NPC',
      entity_explosive: '💣 Explosive Object (Detonates on death)',
      entity_aura: '🔮 Aura / Totem (Emits aura every turn)',
      entity_spawner: '🌀 Spawner / Nest (Spawns enemies every turn)',
      entity_terrain: '🌋 Hazard Zone / Terrain (Freehand Area / Damage & Effects)',
      terrain_duration_label: '⏳ Terrain Duration (Turns):',
      terrain_duration_hint: 'Self-destructs after this many turns',
      terrain_theme_label: '🎨 Visual Terrain Theme:',
      terrain_theme_fire: '🔥 Sea of Lava & Fire',
      terrain_theme_acid: '🧪 Caustic Acid Pool',
      terrain_theme_poison: '💨 Noxious Gas / Fog',
      terrain_theme_ice: '❄️ Freezing Frost Field',
      terrain_theme_bramble: '🌿 Thorny Brambles & Vines',
      terrain_theme_custom: '✨ Mystic Energy Field',
      btn_draw_terrain: 'Draw Terrain on Map (Freehand Shape)',
      btn_redraw_terrain: 'Redraw Terrain Shape (Freehand)',
      btn_pulse_terrain: '🌋 Pulse Terrain Now',
      terrain_drawing_title: 'Freehand Terrain Drawing Active',
      terrain_drawing_hint: 'Click & drag on the map to draw an irregular zone (Release to close • ESC: Cancel)',
      object_function_title: '⚙️ Object Function Settings',
      object_hint_explosion: 'Explosion / Area Effect',
      object_radius_label: 'Effect Radius (px):',
      object_damage_label: 'Damage Amount:',
      object_damage_type_label: 'Damage Type:',
      damage_type_fire: '🔥 Fire',
      damage_type_necrotic: '💀 Necrotic',
      damage_type_poison: '🧪 Poison',
      damage_type_acid: '🧪 Acid',
      damage_type_lightning: '⚡ Lightning',
      damage_type_cold: '❄️ Cold',
      damage_type_force: '🌀 Force',
      damage_type_radiant: '✨ Radiant',
      damage_type_physical: '⚔️ Physical',
      target_filter_label: 'Target Filter:',
      target_filter_all: '👥 Everyone (Friend & Foe)',
      target_filter_players: '🛡️ Players Only',
      target_filter_markers: '👾 Creatures Only',
      apply_status_effect_label: '✨ Apply Status Effect:',
      status_select_opt: '— Select Status Effect (Optional) —',
      destroy_on_detonate: '💥 Remove from map when exploded',
      aura_timing_label: '🔮 Aura Trigger Timing:',
      aura_timing_turn: '⚡ On its turn (Every Turn)',
      aura_timing_round: '🔄 At Round Start',
      spawner_preset_label: '👾 Enemy Template to Spawn:',
      spawner_preset_opt: '— Select Enemy —',
      spawner_count_label: 'Count Per Wave:',
      spawner_radius_label: 'Spawn Radius (px):',
      spawner_timing_label: 'Timing:',
      spawner_destroy_label: '💥 Destroy / Remove from map when HP reaches 0',
      current_hp_label: 'Current HP:',
      max_hp_label: 'Max HP:',
      size_px_label: 'Size (px):',
      ac_label: 'AC:',
      ac_bonus_label: 'AC Bonus:',
      kenan_has_darkness: '🌑 Possesses Darkness',
      kenan_current_darkness: 'Current Darkness:',
      kenan_max_darkness: 'Max Darkness:',
      stat_bonus_hint: 'Stat / Bonus (For Attacks)',
      assign_attacks_to_token: '⚡ Assign Attacks to Token (Optional)',
      attacks_loading: 'Loading attack presets...',
      spawn_to_map_btn: '🚀 Spawn to Map',
      spawn_to_map_title: 'Places token on map with specified properties',
      save_token_preset_btn: '💾 Save as Preset',
      save_token_preset_title: 'Saves HP, stats, name, and image values as a schema to database',
      tab_dice_log: 'Dice & Log',
      tab_combat: 'Combat',
      tab_bestiary: 'Bestiary',
      tab_map_room: 'Map & Room',
      module_quick_dice: 'Quick Dice Pool',
      module_game_logs: 'Game Logs',
      module_attack_preset: 'Attack Preset',
      module_attacker_target: 'Attacker & Target',
      module_modifiers: 'Modifiers',
      module_damage_channels: 'Damage Channels',
      module_combat_log: 'Combat Log',
      module_quick_spawner: 'Quick Token & Monster Spawner',
      module_create_token: 'Create Token & Schemas',
      module_map_tools: 'Map & Background',
      module_manage_players: 'Manage Players',
      dm_pen_title: 'DM Pen Color',
      drawing_color_label: 'Drawing Color:',
      update_color_btn: 'Update Color',
      bg_url_label: 'Background URL:',
      bg_url_placeholder: 'Enter URL or drag an image...',
      change_bg_btn: 'Change Background',
      clear_all_drawings_btn: 'Clear All Drawings',
      manage_players_title: 'Manage Players',
      no_connected_players: 'No connected players.',
      selected_player_title: 'Selected Player',
      token_size_label: '📏 Token Size:',
      size_tiny_title: 'Tiny (35px)',
      size_medium_title: 'Medium (Standard 1x1) — 50px',
      size_large_title: 'Large (2x2) — 80px',
      size_huge_title: 'Huge (3x3) — 120px',
      size_gargantuan_title: 'Gargantuan (4x4) — 160px',
      corruption_label: 'Corruption:',
      stats_label: 'Stat / Bonus',
      spell_slots_label: 'Spell Slots',
      active_status_effects_label: '✨ Active Status Effects:',
      clear_all_effects_btn: 'Remove All',
      add_status_effect_opt: '— Add Status Effect —',
      duration_placeholder: 'Rounds (Blank=Permanent)',
      add_effect_btn: '➕ Add',
      assigned_attacks_title: '⚔️ Assigned Attacks (Hotbar Loadout):',
      assigned_attacks_count: '({n} Selected)',
      assigned_attacks_hint: 'Select attacks to display on bottom hotbar (Unlimited)',
      search_attacks_placeholder: 'Search attacks...',
      select_all_btn: 'Select All',
      clear_btn: 'Clear',
      right_click_delete_marker_hint: '* Right-click on a marker to delete it.',

      // Attack Panel
      attack_panel_title: '⚔️ Attack / Damage Panel',
      equipped_preset_heading: '🎯 Equipped Attack Preset',
      btn_presets: '⚙️ Presets',
      free_attack_opt: '— Free Attack (Custom Dice Pool) —',
      stat_chip: 'STR',
      physical_chip: 'Physical',
      half_miss_chip: '🛡️ Miss: ½ Damage',
      status_chip: '✨ Status',
      aoe_chip: '💥 Area Damage',
      attacker_and_target_heading: '🗡️ Attacker & 🎯 Target',
      refresh_list_title: 'Refresh List',
      attacker_select_label: '🗡️ Attacker (stats are used):',
      attacker_select_opt: '— Select Attacker —',
      no_attacker_selected: 'No attacker selected',
      target_select_label: '🎯 Target (checks AC, receives damage):',
      target_clear_title: 'Clear all targets and selection rings',
      target_select_opt: '— Select Target —',
      target_ctrl_hint: '💡 You can multi-select targets with <strong>Ctrl + Left Click</strong> on map tokens.',
      no_target_selected: 'No target selected',
      modifiers_heading: '📊 Modifiers',
      dice_stat_label: 'Dice Stat',
      target_ac_label: 'Target AC',
      manual_bonus_label: 'Manual Bonus',
      attack_count_label: 'Attack Count',
      advantage_label: 'Advantage',
      disadvantage_label: 'Disadvantage',
      damage_channels_heading: '⚔️ Damage Channels',
      phys_main_channel: 'Physical/Main:',
      type_slashing: '⚔️ Slashing',
      type_bludgeoning: '🔨 Bludgeoning',
      type_piercing: '🏹 Piercing',
      type_magic: '✨ Magic',
      no_dice_selected: 'No dice selected',
      roll_this_pool_only: 'Roll Pool',
      clear_pool_title: 'Clear Pool',
      elem1_label: 'Fire/El.1',
      elem2_label: 'Cold/El.2',
      spell_slot_control_title: '✨ Spell Slot Usage',
      required_min_lvl: 'Required: Min Lvl {n}',
      btn_attack: '⚔️ ATTACK',
      btn_heal: '💚 HEAL',
      combat_log_title: 'Combat Log',
      apply_damage_btn: 'Apply Damage',
      apply_heal_btn: 'Apply Heal',

      // Player Info Panel
      my_character_heading: 'My Character',
      customize_token_heading: 'Customize Token',
      token_img_label_player: 'Token Image URL:',
      token_color_label_player: 'Drawing & Token Color:',
      apply_btn_player: 'Apply',
      clear_my_drawings_btn: 'Clear Only My Drawings',
      other_players_heading: 'Other Players',
      no_other_players: 'No other players in the room.',
      char_info_failed: 'Could not load character info.',

      // Modals: Marker Editor
      marker_editor_title: 'Edit Token',
      marker_name_label: 'Marker/Token Name (letter):',
      marker_name_placeholder: 'e.g.: G',
      btn_detonate_now: '💥 Detonate',
      btn_pulse_aura: '🔮 Pulse Aura',
      btn_spawn_wave: '🌀 Spawn Wave (Test)',
      save_marker_edit_btn: 'Save',
      cancel_marker_edit_btn: 'Cancel',

      // Modals: Status Toolbox
      status_toolbox_title: '✨ Status Effects & Creator',
      status_target_token_label: '🎯 Target Token:',
      status_target_hint: '💡 You can also select targets with Ctrl+Click from the map',
      status_target_selected_opt: '-- Selected Targets (On Map) --',
      status_tab_presets: '📜 Presets & Custom Templates',
      status_tab_builder: '🛠️ Custom Effect Builder',
      status_effect_name_label: 'Effect Name:',
      status_name_placeholder: 'e.g.: Flaming Curse, Divine Shield',
      status_icon_label: 'Icon / Emoji:',
      status_rules_heading: 'Modifier Rules:',
      rule_dot: '🔥 Damage Over Turn (DoT)',
      rule_blind: '👁️ Blindness',
      rule_blind_desc: '(Own attacks have disadvantage)',
      rule_paralyzed: '⚡ Paralyzed',
      rule_paralyzed_desc: '(All incoming attacks auto-hit & 2x crit)',
      rule_shelter: '🛡️ Shelter',
      rule_shelter_desc: '(Takes no damage - Invulnerable)',
      rule_prepared: '🎯 Prepared',
      rule_prepared_desc: '(Incoming attacks have disadvantage)',
      rule_unstoppable: '🦏 Unstoppable',
      rule_unstoppable_desc: '(Immune to paralysis)',
      rule_res_title: '🛡️ Damage Resistances (0.5x Damage):',
      res_bludgeoning: '🔨 Bludgeoning Resistance',
      res_slashing: '⚔️ Slashing Resistance',
      res_piercing: '🏹 Piercing Resistance',
      res_magic: '🔮 Magic Resistance',
      rule_vuln_title: '💥 Damage Vulnerabilities (2x Damage):',
      vuln_bludgeoning: '💥🔨 Bludgeoning Vulnerability',
      vuln_slashing: '💥⚔️ Slashing Vulnerability',
      vuln_piercing: '💥🏹 Piercing Vulnerability',
      vuln_magic: '💥✨ Magic Vulnerability',
      duration_label: 'Duration:',
      duration_rounds_label: 'Rounds / Turns',
      duration_permanent_label: 'Permanent / Indefinite',
      btn_save_status_template: '💾 Save Template',
      btn_apply_status_to_target: '⚡ Apply to Target',

      // Modals: Attack Presets
      attack_presets_modal_title: '🎯 Attack Presets Manager',
      atk_tab_list: '📜 Attack Presets Catalog',
      atk_tab_builder: '🛠️ Create New Attack (Builder)',
      atk_search_placeholder: 'Search presets (name, stat, type)...',
      btn_new_preset: '+ Add New Preset',
      builder_mode_new: '✨ Create New Attack Preset (Unlimited)',
      builder_mode_edit: '✏️ Edit Preset: {name}',
      btn_cancel_edit_preset: '✕ Cancel / Back to New Preset',
      atk_name_label: 'Attack / Action Name:',
      atk_name_placeholder: 'e.g.: Divine Smite, Vampiric Strike',
      atk_stat_label: 'Dice Stat (Bonus):',
      atk_nature_label: 'Action Role / Nature:',
      nature_damage: '⚔️ Damage Attack (Direct Dice/Damage)',
      nature_heal: '💚 Healing / Restore HP (Direct Healing)',
      nature_hybrid: '🩸 Hybrid (Deal Damage & Drain/Restore HP)',
      heal_settings_title: '💚 Healing & HP Restore Settings',
      heal_settings_hint: 'Healing and vampiric life drain',
      heal_dice_label: 'Healing Dice:',
      heal_target_label: 'Who receives the healing?',
      heal_target_self: '👤 Caster / Attacker (Self / Lifesteal)',
      heal_target_other: '🎯 Targeted Entity (Ally / Friend)',
      lifesteal_percent_label: '🩸 Lifesteal Percentage (%):',
      lifesteal_percent_desc: '% of dealt damage restored as HP',
      attack_count_builder: 'Attack Count:',
      consumes_spell_slot_check: '✨ Consumes Spell Slot',
      base_spell_lvl_label: 'Base Spell Level (Minimum):',
      base_spell_lvl_desc: 'Requires at least this level slot. Higher slots scale with tabs below.',
      lvl_tab_1: 'Level 1 (Base)',
      lvl_tab_2: 'Level 2',
      lvl_tab_3: 'Level 3',
      lvl_tab_4: 'Level 4',
      copy_base_to_lvl: '📋 Copy Base',
      clear_curr_lvl: '🗑️ Reset Level',
      dice_pools_heading: '🎲 Dice Pools',
      main_damage_pool: 'Main Damage:',
      status_on_hit_label: 'Attach Status Effect on Hit:',
      status_none_opt: '— No Status Effect —',
      half_miss_check: '🛡️ Deal Half Damage on Miss',
      is_aoe_check: '💥 Area Damage (AoE)',
      is_aoe_desc: 'Deals explosion damage to surrounding enemies on hit',
      aoe_radius_label: 'Explosion Radius:',
      meters_unit: 'Meters (m)',
      meters_grid_hint: '(~1 grid square)',
      desc_note_label: 'Description / Note:',
      desc_note_placeholder: 'e.g.: 1d8+2 Slashing + 1d6 Fire. Applies Burn on hit.',
      btn_save_atk_preset: '💾 Save Preset',
      btn_equip_and_save_preset: '⚡ Equip & Save',

      // Modals: Batch Assign Attacks
      batch_attacks_modal_title: '⚡ Batch Assign Attacks to Tokens',
      batch_attacks_intro: 'Assign attack presets to existing or selected tokens (monsters/NPCs) on the map at once.',
      batch_col_tokens_title: '👾 1. Select Target Tokens',
      batch_tokens_count: '{n} Tokens',
      batch_search_tokens: 'Search tokens...',
      batch_col_attacks_title: '⚔️ 2. Select Attacks to Assign',
      batch_attacks_count: '{n} Attacks',
      batch_search_attacks: 'Search attack presets...',
      batch_mode_label: 'Assignment Mode:',
      batch_mode_append: '➕ Append to Existing',
      batch_mode_replace: '🔄 Replace (Overwrite with New)',
      batch_summary_badge: '{tokens} Tokens | {attacks} Attacks selected',
      btn_submit_batch_attacks: '⚡ Assign to Selected Tokens',

      // Modals: AoE Damage
      aoe_modal_title: '💥 Apply Area of Effect Damage (AoE)',
      aoe_radius_info: 'Selected Area Radius: {radius} px',
      aoe_radius_info_full: 'Selected Area: Radius {radius} px (~{feet} ft)',
      aoe_targets_count: '{n} Targets Covered',
      aoe_targets_section: 'Affected Targets:',
      aoe_exempt_hint: '(Uncheck to exempt)',
      aoe_damage_input_label: 'Damage Amount to Apply:',
      aoe_damage_placeholder: 'e.g.: 25',
      aoe_reselect_btn: '🔄 Reselect',
      aoe_submit_btn: '🔥 Apply Damage',
      aoe_active_banner: '🎯 AoE Area Damage Mode: Drag on map to select circle area',
      aoe_combat_only_warn: '⚠️ Area damage can only be used while Combat Mode is active.',
      aoe_start_hint: '🎯 AoE Damage Mode: Click and drag on map to set radius. [Cancel: ESC]',
      aoe_no_targets_found: '⚠️ No tokens or targets found in the selected area.',
      aoe_alert_no_targets: 'At least one target must be selected to apply damage in the area.',
      aoe_detonating_btn: 'Detonating...',

      // Combat Tracker Logs & Display
      combat_round_display: 'Round {n}',
      combat_started_log: '⚔️ Combat Mode Started! Initiative rolls completed.',
      combat_ended_log: '🏳️ Combat Mode Ended.',
      no_attacks_assigned_notice: '⚠️ No attacks assigned to this character (Select from panel).',
      marker_fallback: 'Marker',
      player_fallback: 'Player',
      no_connected_players: 'No connected players.',
      no_other_players: 'No other players in room.',
      player_joined_log: '{name} joined.',
      map_manually_saved_log: 'Map manually saved.',
      confirm_clear_own_drawings: 'Are you sure you want to clear your own drawings?',
      confirm_clear_all_drawings: 'Are you sure you want to clear ALL drawings?',
      dice_rolled_log: '<span style="font-weight: bold;">{name}</span> rolled d{type}: <strong>{result}</strong>',
      dice_rolled_crit_success: '<span style="font-weight: bold;">{name}</span> rolled d20: <strong style="color: #2ecc71;">20 (Critical Success!)</strong>',
      dice_rolled_crit_fail: '<span style="font-weight: bold;">{name}</span> rolled d20: <strong style="color: #e74c3c;">1 (Critical Failure!)</strong>',
      dice_toast_text: '{name}: d{type} 🎲 {result}',
      dice_toast_crit_success: '{name}: 🎲 20 (Critical!)',
      dice_toast_crit_fail: '{name}: 🎲 1 (Critical!)',
      toggle_panel_aria: 'Toggle Panel',
      logged_in_as_dm: 'Logged in as DM.',
      logged_in_as_player: 'Logged in as {name}.',
      unknown_error: 'Unknown error',
      rolled_dice: 'rolled d{type}',

      // Token Context Menu
      token_ctx_size_label: 'Token Size:',
      token_ctx_custom_placeholder: 'Custom px',
      token_ctx_apply: 'Apply',
      token_ctx_edit_char: '⚙️ Edit Character',

      // Alerts & Confirms
      alert_token_not_found: 'Edited token could not be found!',
      alert_select_status: 'Please select a status effect to add!',
      alert_player_not_found: 'Edited player could not be found!',
      alert_images_only: 'Please drag image files only.',
      alert_image_upload_fail: 'Failed to upload image: ',
      alert_image_upload_err: 'An error occurred while uploading image.',
      alert_file_read_err: 'File could not be read!',
      alert_select_target_status: 'Please select at least one TARGET to apply the effect!',
      alert_give_status_name: 'Please give the effect a Name!',
      alert_status_saved: '"{name}" custom status template saved!',
      alert_select_batch_tokens: 'Please select at least one target token.',
      alert_select_batch_attacks: 'Please select at least one attack preset to assign.',
      alert_select_attacker: 'Please select an ATTACKER!',
      alert_select_target: 'Please select at least one TARGET!',
      alert_spell_slot_req: 'This attack requires at least a Level {lvl} spell slot!',
      alert_no_spell_slots: '{name} has no Level {lvl} spell slots left! Please select another level or rest.',
      alert_no_damage_or_spell: 'No damage or spell to apply!',
      alert_give_preset_name: 'Please enter a Name for the attack preset!',
      alert_preset_saved: '"{name}" attack preset saved!',
      confirm_delete_template: 'Are you sure you want to permanently delete the "{name}" template?',
      confirm_delete_preset: 'Are you sure you want to delete the "{name}" preset?',

      // Default Status Preset Names
      preset_burn_name: 'Burn',
      preset_bleed_name: 'Bleeding',
      preset_blind_name: 'Blindness',
      preset_paralyzed_name: 'Paralyzed',
      preset_regen_name: 'Regeneration',
      preset_blessed_name: 'Blessed',
      preset_lifesteal_name: 'Life Drain',

      // Default Attack Preset Names
      atk_preset_flame_sword_name: 'Flame Sword',
      atk_preset_cure_wounds_name: 'Cure Wounds',
      atk_preset_vampiric_touch_name: 'Vampiric Touch',

      // Shortcuts & Token Removal
      remove_token_btn: 'Remove Token',
      module_shortcuts_guide: 'Keyboard Shortcuts & Guide',
      shortcuts_search_placeholder: 'Search shortcuts...',
      shortcuts_group_general: '⚡ Quick Actions & Palette',
      shortcuts_group_combat: '⚔️ Combat & Turn Management',
      shortcuts_group_camera: '🗺️ Camera & Navigation',
      shortcuts_group_draw: '🎨 Drawing Toolbar',

      // Active Map Tokens List
      module_map_tokens: 'Active Map Tokens',
      map_tokens_search_placeholder: 'Search map tokens...',
      map_tokens_empty: 'No tokens on map currently.',
      map_token_quick_remove_title: 'Quick Remove from Map',
      map_token_click_edit_hint: 'Click to view details & edit',
      token_editing_badge_text: 'EDITING',

      // Layout Editor (F6)
      layout_editor_title: 'Layout Editor',
      layout_editor_btn_title: 'Layout Editor (F6) — Drag HUD elements to customize position',
      layout_reset: 'Reset',
      layout_close: 'Close',
      layout_mode_on: '🔓 Layout Edit Mode Active — Drag elements to reposition',
      layout_mode_off: '🔒 Layout Edit Mode Closed — Positions saved',
      layout_reset_done: '↩️ All elements restored to default positions',
      layout_el_draw_toolbar: '✏️ Drawing Tools',
      layout_el_zoom_controls: '🔍 Zoom Controls',
      layout_el_combat_btn: '⚔️ Combat Mode',
      layout_el_aoe_btn: '💥 Area Damage (AoE)',
      layout_el_combat_bar: '⚔️ Combat & Initiative Bar',
      layout_el_action_hotbar: '🎯 Action & Attack Hotbar',
      layout_alt_drag_saved: '📍 Position saved',
      shortcut_layout_editor: 'Layout Editor — Drag HUD elements to customize position',

      // Map Grid System
      module_map_grid: 'Map Grid & Cell Settings',
      grid_enabled_label: 'Show Grid (Active)',
      grid_snap_label: '🧲 Snap Tokens to Cell (Movement Prep)',
      grid_size_label: '📏 Cell / Square Size:',
      grid_thickness_label: '✏️ Border / Line Thickness:',
      grid_color_label: '🎨 Grid Color:',
      grid_opacity_label: '👁️ Opacity:',
      grid_presets_title: 'Quick Sizes:',
      grid_style_label: 'Line Style:',
      grid_style_solid: 'Solid Line',
      grid_style_dashed: 'Dashed Line',
      grid_style_dotted: 'Dotted Line',
      grid_show_coords_label: 'Show Coordinates (A1, B2..)',
      grid_map_dimensions: 'Map Size:',
      grid_cell_distribution: 'Grid Distribution:',
      grid_total_cells: 'Total Squares:',
      grid_reset_btn: '↩️ Reset to Default Grid',
      grid_saved_toast: 'Grid settings synchronized',

      // Attack Delivery & Combat Grid Effects
      delivery_type_label: '🎯 Attack Delivery Type:',
      delivery_normal: '⚔️ Standard / Direct (Melee/Direct)',
      delivery_projectile: '🏹 Ranged Projectile (Visual Missile Flight)',
      delivery_ranged_aoe: '💥 Ranged AoE Blast (Point Select & Explosion)',
      delivery_dash: '⚡ Dash / Charge Attack (Line Damage to Cell)',
      dash_width_label: 'Dash Corridor Width (px):',
      push_cells_label: '💨 Push Target (Knockback):',
      push_cells_hint: 'cells pushed back (0 = off)',
      pull_cells_label: '🧲 Pull Target (Drag Closer):',
      pull_cells_hint: 'cells pulled closer (0 = off)',
      btn_select_aoe_target: '🎯 Select Target Area on Map',
      btn_select_dash_target: '⚡ Select Dash Destination on Map',
      targeting_active_hint: 'Click map to confirm target (ESC to cancel)',
      target_area_locked: 'Target area locked at cell',
      dash_dest_locked: 'Dash destination locked at cell',
      combat_pushed_log: 'pushed back',
      combat_pulled_log: 'pulled closer',
      targeting_type_label: '🎯 Targeting Mode:',
      targeting_single_opt: '🎯 Single Target (Click & Apply Instantly)',
      targeting_multi_opt: '🎯🎯 Multi Target (Multi-Select / Stacked Shots)',
      upcast_scaling_title: '⚡ Upcast Scaling (Per Extra Slot Level)',
      upcast_extra_dice_label: 'Extra Dice / Level:',
      upcast_extra_dice_ph: '1d6, 1d8, 1d4+1',
      upcast_extra_targets_label: 'Extra Targets / Level:',
      upcast_custom_note_label: 'Custom Upcast Note:',
      upcast_custom_note_ph: 'Range / AoE scaling note...',
      spell_slot_picker_title: 'Choose Spell Slot Level',
      spell_slot_remaining: 'Remaining',
      spell_slot_empty: 'Depleted',
      spell_slot_cancel: 'Cancel',
      spell_slot_selected_preview: 'Selected',
      floating_miss_text: 'MISS',
      vision_range_label: '👁️ Vision (Cells):',
      vision_range_cell_unit: 'Cells',
      module_fog_editor: 'Fog of War & Map Editor',
      fog_enabled_label: '🌫️ Fog of War Active',
      fog_share_vision_label: '🤝 Share Party Vision',
      fog_dm_preview_label: '👁️ Preview Player View (DM)',
      map_editor_start_btn: '🛠️ Open Map Editor (Walls / Interiors)',
      map_editor_stop_btn: '🛠️ Close Map Editor (ESC)',
      map_editor_snap_label: '🧲 Snap Drawing to Grid',
      map_tool_wall_line: '🧱 Draw Wall',
      map_tool_wall_rect: '⬜ Room Box',
      map_tool_door_toggle: '🚪 Place Door',
      map_tool_interior_poly: '🏠 Interior Zone',
      map_tool_interior_rect: '▣ Interior Box',
      map_tool_elevation_rect: '🏔️ Draw Elevation',
      map_tool_elevation_poly: '⛰️ Elevation Poly',
      map_tool_reveal: '🔓 Reveal/Hide',
      map_tool_eraser: '🧽 Eraser',
      map_editor_undo_btn: '↩️ Undo (Ctrl+Z)',
      fog_clear_walls_btn: '🗑️ Clear Walls',
      fog_clear_interiors_btn: '🗑️ Clear Interiors',
      fog_clear_elevations_btn: '🗑️ Clear Elevations',
      fog_reset_explored_btn: '🔄 Reset Fog',
      fog_interiors_title: '🏠 Interior Zones:',
      fog_no_interiors: 'No interior zones defined yet.',
      fog_elevations_title: '🏔️ Elevation / Platform Zones:',
      fog_no_elevations: 'No elevation zones defined yet.',
      module_saved_maps: 'Saved Maps Library',
      saved_map_name_ph: 'Map name (e.g. Goblin Cave)...',
      saved_map_save_btn: '💾 Save Map',
      saved_maps_empty: 'No saved maps yet.',
      targeting_aoe_opt: '💥 Area of Effect (AoE — Live Overlay)',
      max_targets_label: 'Max Targets / Shots:',
      allow_duplicates_label: 'Allow clicking the same target multiple times (x2, x3...)',
      aoe_shape_label: 'Area Shape:',
      aoe_shape_circle: '⭕ Circle',
      aoe_shape_cone: '📐 Cone',
      aoe_shape_line: '📏 Line',
      aoe_shape_square: '⬛ Square / Cube',

      // BG3 (5e) Character & NPC Rework
      bg3_level_label: 'Level:',
      bg3_cr_label: 'CR:',
      bg3_race_label: 'Race:',
      bg3_class_label: 'Class / Role:',
      bg3_cell_size_label: '📐 Cell Size:',
      bg3_temp_hp_label: 'Temp HP:',
      bg3_speed_label: 'Speed (ft):',
      bg3_init_bonus_label: 'Init Bonus:',
      bg3_roll_4d6_btn: '🎲 4d6',
      bg3_std_array_btn: '📊 15..8',
      bg3_defenses_saves_summary: '🛡️ Saves, Defenses & Spellcasting (BG3)',
      bg3_save_prof_title: 'Saving Throw Proficiencies:',
      bg3_spell_ability_label: 'Spellcasting Ability:',
      bg3_damage_defenses_title: 'Resistances / Vulnerabilities / Immunities:',
      bg3_dm_notes_label: 'DM Tactical Notes:',
      bg3_instance_notice: '📌 Editing map instance — master template stays unchanged.',

      // BG3 Inventory, Equipment & Item Forge (Phase 1)
      bg3_eq_section_title: '🎒 Inventory & Equipment (BG3)',
      module_item_forge: 'Item Forge & Library',
      bg3_item_name_label: 'Item Name:',
      bg3_item_name_ph: 'e.g. Sunblade +1...',
      bg3_item_type_label: 'Item Type:',
      bg3_item_rarity_label: 'Rarity:',
      bg3_item_weight_label: 'Weight (lb):',
      bg3_item_value_label: 'Value (gp):',
      bg3_item_slot_hint_label: 'Default Slot:',
      bg3_item_icon_label: 'Icon (Emoji/URL):',
      bg3_item_desc_label: 'Description:',
      bg3_item_save_btn: '💾 Save Item',
      bg3_item_search_ph: 'Search items...',
      hotbar_cat_all: 'All',
      hotbar_cat_weapons: '⚔️ Weapons',
      hotbar_cat_spells: '✨ Spells',
      hotbar_cat_custom: '⚡ Presets',
      hotbar_short_rest_btn: '⛺ Short Rest'
    }
  };

  translations.tr = translations.en;

  class I18nManager {
    constructor() {
      // Phase R2: English-first UI lock (ignore stale 'tr' stored from older sessions)
      try {
        if (localStorage.getItem(STORAGE_KEY) === 'tr') {
          localStorage.setItem(STORAGE_KEY, DEFAULT_LANG);
        }
      } catch (_) {}
      this.currentLang = DEFAULT_LANG;
      this.translations = translations;
    }

    getLanguage() {
      return this.currentLang;
    }

    setLanguage(lang) {
      if (lang !== 'en' && lang !== 'tr') return;
      // Keep UI consistently in natural D&D 5e / BG3 English
      this.currentLang = 'en';
      try {
        localStorage.setItem(STORAGE_KEY, 'en');
      } catch (e) {
        console.warn('localStorage not accessible for i18n:', e);
      }
      document.documentElement.lang = 'en';
      this.translateDOM();
      this.updateSwitcherButtons();

      // Trigger custom event so all scripts can react
      const event = new CustomEvent('dnd:languageChange', {
        detail: { lang: this.currentLang }
      });
      window.dispatchEvent(event);
      document.dispatchEvent(event);
    }

    t(key, params = {}, fallback = null) {
      const dict = this.translations[this.currentLang] || this.translations.en;
      let text = dict[key];

      if (text === undefined) {
        // Fallback to English dictionary
        text = this.translations.en[key];
      }

      if (text === undefined) {
        return fallback != null ? fallback : key;
      }

      // Replace interpolation params like {name}
      if (params && typeof params === 'object') {
        Object.entries(params).forEach(([paramKey, val]) => {
          text = text.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), val != null ? String(val) : '');
        });
      }

      return text;
    }

    /**
     * Translates default preset names/descriptions if applicable
     */
    translatePresetName(id, originalName) {
      if (!id) return originalName;
      const key = `${id}_name`;
      const trans = this.t(key, {}, null);
      if (trans && trans !== key) return trans;
      return originalName;
    }

    translateDOM(root = document) {
      // 1. Plain text elements
      const elements = root.querySelectorAll('[data-i18n]');
      elements.forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (!key) return;
        let params = {};
        const paramsAttr = el.getAttribute('data-i18n-params');
        if (paramsAttr) {
          try { params = JSON.parse(paramsAttr); } catch (e) {}
        }
        const translation = this.t(key, params, null);
        if (translation && translation !== key) {
          el.textContent = translation;
        }
      });

      // 2. HTML elements
      const htmlElements = root.querySelectorAll('[data-i18n-html]');
      htmlElements.forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        if (!key) return;
        let params = {};
        const paramsAttr = el.getAttribute('data-i18n-params');
        if (paramsAttr) {
          try { params = JSON.parse(paramsAttr); } catch (e) {}
        }
        const translation = this.t(key, params, null);
        if (translation && translation !== key) {
          el.innerHTML = translation;
        }
      });

      // 3. Placeholders
      const placeholderElements = root.querySelectorAll('[data-i18n-placeholder]');
      placeholderElements.forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (!key) return;
        const translation = this.t(key, {}, null);
        if (translation && translation !== key) {
          el.placeholder = translation;
        }
      });

      // 4. Titles / Tooltips
      const titleElements = root.querySelectorAll('[data-i18n-title]');
      titleElements.forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        if (!key) return;
        const translation = this.t(key, {}, null);
        if (translation && translation !== key) {
          el.title = translation;
        }
      });

      // 5. Aria Labels
      const ariaElements = root.querySelectorAll('[data-i18n-aria]');
      ariaElements.forEach(el => {
        const key = el.getAttribute('data-i18n-aria');
        if (!key) return;
        const translation = this.t(key, {}, null);
        if (translation && translation !== key) {
          el.setAttribute('aria-label', translation);
        }
      });

      // 6. Page Title
      const titleTag = document.querySelector('title[data-i18n]');
      if (titleTag) {
        const key = titleTag.getAttribute('data-i18n');
        if (key) document.title = this.t(key);
      }
    }

    updateSwitcherButtons() {
      const buttons = document.querySelectorAll('.lang-btn');
      buttons.forEach(btn => {
        const btnLang = btn.getAttribute('data-lang');
        if (btnLang === this.currentLang) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
    }

    bindSwitchers() {
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('.lang-btn');
        if (!btn) return;
        const lang = btn.getAttribute('data-lang');
        if (lang && (lang === 'en' || lang === 'tr')) {
          this.setLanguage(lang);
        }
      });
      this.updateSwitcherButtons();
    }

    init() {
      document.documentElement.lang = this.currentLang;
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
          this.translateDOM();
          this.bindSwitchers();
        });
      } else {
        this.translateDOM();
        this.bindSwitchers();
      }
    }
  }

  // Create singleton instance
  window.i18n = new I18nManager();
  window.I18n = window.i18n;
  window.t = window.i18n.t.bind(window.i18n);
  window.i18n.init();
})();
