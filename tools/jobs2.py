import os
J=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','jobs')
PRE="Use your image generation tool to create exactly one image. Do not write code. "
SPR=("Game sprite sheet for a top-down 2D shooter. STRICT orthographic camera looking STRAIGHT DOWN from directly overhead (bird's-eye, 90 degrees, like Hotline Miami / Door Kickers sprites): "
 "we see the top of the head, the shoulders and the arms; legs are mostly hidden under the body. Every figure faces toward the TOP of the image (forward = up). "
 "Background must be ONE flat solid pure magenta color (#FF00FF) everywhere, no gradient, no floor, no cast shadows, no ground texture. Figures well separated with lots of magenta between them, none touching the edges. "
 "Painterly, realistic proportions, crisp silhouette edges, dark gloomy palette, rain-wet highlights. No text, no labels, no grid lines.")
TEX=("Seamless tileable square 1:1 texture, viewed straight down orthographically, evenly lit (no vignette, no strong shadows, no perspective), "
 "dark moody palette for a gloomy rain-soaked neo-noir game, painterly but detailed. No text.")
PROP=("Sprite sheet of separate props for a top-down 2D game, STRICT orthographic view straight down from directly overhead. "
 "Background ONE flat solid pure magenta (#FF00FF) everywhere, no floor, no cast shadows. Props well separated with magenta gaps, none touching each other or the edges. "
 "Dark, moody, realistic painterly style matching a rain-soaked neo-noir thriller. No text, no labels.")
jobs={
's_hero_poses':("Wide 3:2. "+SPR+" Six poses of the SAME man (the operative in the reference image: black wet tactical overcoat, black suit, harness, tri-lens green night-vision goggles on his head, gloves, suppressed pistol), arranged in 3 columns x 2 rows: "
  "1) standing, both arms extended forward holding the suppressed pistol; 2) walking, one arm forward with pistol, coat swinging; 3) crouched low aiming pistol forward, coat spread on the ground; "
  "4) lying prone flat on his belly, legs extended down behind him, both arms forward with pistol; 5) mid dodge-roll, tucked into a ball; 6) dead, lying on his back with arms out.",["art/jobs/c_hero/out.png"]),
's_hero_parts':("Square 1:1. "+SPR+" Separate body parts of the SAME operative (from the reference) for a 2D cutout animation rig, each part isolated: "
  "1) upper body only from directly above: head with tri-lens goggles, shoulders, coat collar, both arms extended forward holding a suppressed pistol, cut off at the waist; "
  "2) the lower skirt of his long dark overcoat alone, as seen from above (a flared trapezoid of wet black leather); 3) his left boot and leg seen from above; 4) his right boot and leg seen from above; "
  "5) the same upper body holding a compact submachine gun; 6) the same upper body holding a pump shotgun.",["art/jobs/c_hero/out.png"]),
's_en_guard':("Wide 3:2. "+SPR+" Four poses of the SAME syndicate bodyguard (pinstripe black suit, red armband, earpiece, slicked dark hair, pistol) from the reference image (leftmost figure): "
  "1) standing aiming pistol forward one-handed; 2) walking with pistol lowered; 3) crouched aiming; 4) dead lying on his back, arms flung out.",["art/jobs/c_enemies/out.png"]),
's_en_rifle':("Wide 3:2. "+SPR+" Four poses of the SAME tactical rifleman (helmet with NVG mount, balaclava, plate carrier, red armband, carbine with flashlight) from the reference (second figure): "
  "1) standing aiming the carbine forward; 2) walking, carbine at low ready; 3) crouched aiming; 4) dead lying on his back.",["art/jobs/c_enemies/out.png"]),
's_en_heavy':("Wide 3:2. "+SPR+" Four poses of the SAME heavy armored shotgunner (bulky dark plate armor, black visor helmet, red armband, pump shotgun) from the reference (middle figure): "
  "1) standing aiming shotgun forward; 2) walking heavily; 3) crouched aiming; 4) dead lying on his back.",["art/jobs/c_enemies/out.png"]),
's_en_dog':("Wide 3:2. "+SPR+" Four poses of the SAME black-and-tan Doberman attack dog with red collar from the reference: 1) standing alert; 2) running, legs stretched; 3) lunging attack, jaws open; 4) dead lying on its side.",["art/jobs/c_enemies/out.png"]),
's_en_shield':("Wide 3:2. "+SPR+" Four poses of the SAME riot-shield operator (helmet with clear visor, black tactical gear, red armband, big dark ballistic shield held in front, pistol) from the reference (rightmost figure). From above the shield is a thick dark curved slab in front of him: "
  "1) standing with shield forward and pistol beside it; 2) walking with shield; 3) crouched behind shield; 4) dead lying on his back, shield dropped beside him.",["art/jobs/c_enemies/out.png"]),
't_floor_wood':("Square. "+TEX+" Dark smoked-oak wide-plank floor of a luxury penthouse, subtle wet reflections.",[]),
't_floor_concrete':("Square. "+TEX+" Polished dark grey concrete floor with faint seams, brutalist luxury.",[]),
't_floor_marble':("Square. "+TEX+" Black marble floor tiles with thin gold-grey veins.",[]),
't_roof':("Square. "+TEX+" Wet black rooftop membrane and gravel with shallow rain puddles and faint drain lines.",[]),
't_wall':("Square. "+TEX+" Top surface of thick raw concrete walls seen from above: dark board-formed concrete, rain stains.",[]),
't_carpet':("Square. "+TEX+" Deep oxblood red luxury wool rug texture with a subtle dark geometric pattern.",[]),
'b_city':("Square 1:1 image: a rainy night city seen from far above, looking straight down from a skyscraper roof: streets with tiny car light trails, rooftops of lower buildings, fog patches, neon signs glow, wet. Dark, desaturated, sodium-orange and teal lights. No text.",[]),
'p_interior':("Square 1:1. "+PROP+" Luxury penthouse furniture, 12 items: a long dark leather sofa, a leather armchair, a low concrete coffee table with books, a long backlit bar counter with bottles, a dining table with 8 chairs, a king bed with dark sheets, a potted bonsai tree, a floor lamp, a large executive desk with laptop and monitor, a grand piano, a marble sculpture on plinth, a tall bookshelf.",["art/jobs/c_loc_tower/out.png"]),
'p_roof':("Square 1:1. "+PROP+" Rooftop equipment, 10 items: a large HVAC unit with two fans, a small air vent, a roof access stair hatch box with door, a water tank, a satellite dish, a stack of wooden crates, a metal toolbox, a large wet cardboard box pile, a generator, a steel rappel anchor point with coiled rope.",["art/jobs/c_loc_tower/out.png"]),
}
for k,(v,refs) in jobs.items():
    d=os.path.join(J,k); os.makedirs(d,exist_ok=True)
    extra=" Use the attached reference image(s) for the character's/style's look." if refs else ""
    open(os.path.join(d,'prompt.txt'),'w').write(PRE+v+extra)
    if refs: open(os.path.join(d,'refs.txt'),'w').write('\n'.join(refs)+'\n')
print(' '.join(jobs))
