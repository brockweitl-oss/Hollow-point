import os
J=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','jobs')
STYLE=("Style: dark, gloomy, rain-drenched neo-noir like The Batman (2022) mixed with the clean clinical look of Splinter Cell; "
 "painterly concept art with crisp edges, deep blacks, desaturated palette with sodium-orange, cold teal and red accents, film grain. "
 "Original characters only, no real actors' likenesses, no text, no logos, no watermarks.")
PRE="Use your image generation tool to create exactly one image. Do not write code. "
jobs={
'c_keyart':"Wide 3:2 key art. A lone original operative codename WRAITH: early 40s, short dark hair, short beard, tired eyes, black tailored suit under a fitted dark tactical overcoat, thin ballistic vest, gloves, suppressed pistol held low, three green glowing night-vision lenses flipped up on his forehead. He stands on a rain-soaked skyscraper rooftop edge at night, a rappel line clipped to his harness, the city below in fog, red laser sights from guards in the lit penthouse windows beneath him.",
'c_hero':"Wide 3:2 character turnaround sheet of the original operative WRAITH on a plain mid-grey background: front, side, back and a top-down overhead view. Black tailored suit, fitted dark tactical overcoat to mid-thigh, slim ballistic vest, rappel harness, thigh holster, gloves, tri-lens green night-vision goggles on forehead, suppressed pistol. Clean readable silhouette.",
'c_enemies':"Wide 3:2 enemy lineup sheet on plain mid-grey background, full body front view, evenly spaced, original syndicate security of 'The Ledger' (red armband motif): 1) suited bodyguard with pistol and earpiece, 2) tactical rifleman with helmet, plate carrier and flashlight-equipped carbine, 3) heavy shotgunner in bulky armor and visor, 4) attack dog handler with a Doberman, 5) riot shield operator. Distinct silhouettes.",
'c_loc_tower':"Wide 3:2 environment concept: a modern brutalist skyscraper penthouse at night in heavy rain. Cutaway showing the rooftop with AC units and a helipad, the glass exterior wall, and inside the dimly lit luxury penthouse: concrete and dark wood, low sofas, a bar, art on walls, armed guards patrolling with flashlights. Moody, mostly dark with pools of warm light.",
}
for k,v in jobs.items():
    d=os.path.join(J,k); os.makedirs(d,exist_ok=True)
    open(os.path.join(d,'prompt.txt'),'w').write(PRE+v+" "+STYLE)
print(' '.join(jobs))
