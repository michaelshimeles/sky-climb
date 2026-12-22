// Collision meshes for the scanned models. Generated data comes from tools/assets/fetch-models.mjs.
/**
 * Real-world sizes in metres (x, y, z), origin at the centre of the base:
 *   aircon       1.80 x 0.92 x 0.37  (exterior_aircon_unit)
 *   alarmclock   0.13 x 0.17 x 0.07  (alarm_clock_01)
 *   armchair     0.85 x 1.07 x 0.77  (ArmChair_01)
 *   barrel       0.56 x 0.88 x 0.56  (Barrel_01)
 *   bathbucket   0.37 x 0.55 x 0.34  (wooden_bucket_01)
 *   bed          0.90 x 1.20 x 2.00  (old_bed_frame)
 *   books        0.55 x 0.24 x 0.16  (book_encyclopedia_set_01)
 *   boombox      0.72 x 0.47 x 0.19  (boombox)
 *   boulder      2.52 x 1.90 x 2.48  (namaqualand_boulder_04)
 *   bust         0.27 x 0.51 x 0.30  (marble_bust_01)
 *   camera       0.21 x 0.08 x 0.26  (Camera_01)
 *   cat          0.15 x 0.28 x 0.25  (concrete_cat_statue)
 *   chandelier   0.75 x 0.80 x 0.82  (Chandelier_01)
 *   chess        0.55 x 0.11 x 0.55  (chess_set)
 *   coveredcar   1.79 x 1.41 x 4.38  (covered_car)
 *   crate        0.82 x 0.35 x 0.41  (wooden_crate_01)
 *   deadtree     3.05 x 0.29 x 0.28  (dead_tree_trunk)
 *   desklamp     0.20 x 0.89 x 0.61  (desk_lamp_arm_01)
 *   duck         0.21 x 0.29 x 0.30  (rubber_duck_toy)
 *   elephant     0.11 x 0.10 x 0.06  (carved_wooden_elephant)
 *   galleon      34.21 x 32.05 x 8.32  (dutch_ship_large_01)
 *   globebust    0.31 x 0.43 x 0.28  (bull_head)
 *   gnome        0.26 x 0.60 x 0.21  (garden_gnome)
 *   gothic       1.47 x 1.74 x 1.56  (gothic_statue)
 *   grandclock   0.63 x 2.19 x 0.43  (vintage_grandfather_clock_01)
 *   horse        0.16 x 0.22 x 0.11  (horse_statue_01)
 *   hydrant      0.87 x 0.80 x 0.32  (fire_hydrant)
 *   lantern      0.12 x 0.29 x 0.10  (Lantern_01)
 *   lion         0.32 x 0.44 x 0.21  (lion_head)
 *   monobloc     0.64 x 0.88 x 0.63  (plastic_monobloc_chair_01)
 *   moonrock     0.11 x 0.06 x 0.09  (moon_rock_03)
 *   pocketwatch  0.06 x 0.08 x 0.02  (pocket_watch)
 *   propane      0.34 x 0.55 x 0.34  (propane_tank)
 *   roadbarrier  1.54 x 0.83 x 0.64  (concrete_road_barrier)
 *   spaceinst    0.41 x 0.27 x 0.20  (vintage_spacecraft_instrument)
 *   streetlamp   0.70 x 3.87 x 0.39  (street_lamp_01)
 *   suitcase     1.61 x 0.57 x 0.24  (vintage_suitcase)
 *   teaset       0.92 x 0.17 x 0.48  (tea_set_01)
 *   teddyrat     0.03 x 0.03 x 0.15  (street_rat)
 *   trashcan     1.78 x 0.91 x 0.55  (metal_trash_can)
 *   treasure     0.96 x 0.62 x 0.52  (treasure_chest)
 *   tv           0.60 x 0.46 x 0.47  (Television_01)
 *   typewriter   0.34 x 0.50 x 0.19  (vintage_telephone_wall_clock)
 *   tyre         0.60 x 0.60 x 0.17  (old_tyre)
 *   ukulele      0.18 x 0.53 x 0.05  (Ukulele_01)
 *   whale        0.93 x 1.07 x 1.37  (bronze_whale_statue)
 *   woodbarrel   0.74 x 0.87 x 0.75  (wine_barrel_01)
 *   woodchair    0.69 x 2.27 x 0.66  (WoodenChair_01)
 */
export interface ModelCollision { id: string; size: number[]; pos: number[]; idx: number[] }
import aircon from './aircon.json' with { type: 'json' };
import alarmclock from './alarmclock.json' with { type: 'json' };
import armchair from './armchair.json' with { type: 'json' };
import barrel from './barrel.json' with { type: 'json' };
import bathbucket from './bathbucket.json' with { type: 'json' };
import bed from './bed.json' with { type: 'json' };
import books from './books.json' with { type: 'json' };
import boombox from './boombox.json' with { type: 'json' };
import boulder from './boulder.json' with { type: 'json' };
import bust from './bust.json' with { type: 'json' };
import camera from './camera.json' with { type: 'json' };
import cat from './cat.json' with { type: 'json' };
import chandelier from './chandelier.json' with { type: 'json' };
import chess from './chess.json' with { type: 'json' };
import coveredcar from './coveredcar.json' with { type: 'json' };
import crate from './crate.json' with { type: 'json' };
import deadtree from './deadtree.json' with { type: 'json' };
import desklamp from './desklamp.json' with { type: 'json' };
import duck from './duck.json' with { type: 'json' };
import elephant from './elephant.json' with { type: 'json' };
import galleon from './galleon.json' with { type: 'json' };
import globebust from './globebust.json' with { type: 'json' };
import gnome from './gnome.json' with { type: 'json' };
import gothic from './gothic.json' with { type: 'json' };
import grandclock from './grandclock.json' with { type: 'json' };
import horse from './horse.json' with { type: 'json' };
import hydrant from './hydrant.json' with { type: 'json' };
import lantern from './lantern.json' with { type: 'json' };
import lion from './lion.json' with { type: 'json' };
import monobloc from './monobloc.json' with { type: 'json' };
import moonrock from './moonrock.json' with { type: 'json' };
import pocketwatch from './pocketwatch.json' with { type: 'json' };
import propane from './propane.json' with { type: 'json' };
import roadbarrier from './roadbarrier.json' with { type: 'json' };
import spaceinst from './spaceinst.json' with { type: 'json' };
import streetlamp from './streetlamp.json' with { type: 'json' };
import suitcase from './suitcase.json' with { type: 'json' };
import teaset from './teaset.json' with { type: 'json' };
import teddyrat from './teddyrat.json' with { type: 'json' };
import trashcan from './trashcan.json' with { type: 'json' };
import treasure from './treasure.json' with { type: 'json' };
import tv from './tv.json' with { type: 'json' };
import typewriter from './typewriter.json' with { type: 'json' };
import tyre from './tyre.json' with { type: 'json' };
import ukulele from './ukulele.json' with { type: 'json' };
import whale from './whale.json' with { type: 'json' };
import woodbarrel from './woodbarrel.json' with { type: 'json' };
import woodchair from './woodchair.json' with { type: 'json' };
const all: Record<string, ModelCollision> = { aircon, alarmclock, armchair, barrel, bathbucket, bed, books, boombox, boulder, bust, camera, cat, chandelier, chess, coveredcar, crate, deadtree, desklamp, duck, elephant, galleon, globebust, gnome, gothic, grandclock, horse, hydrant, lantern, lion, monobloc, moonrock, pocketwatch, propane, roadbarrier, spaceinst, streetlamp, suitcase, teaset, teddyrat, trashcan, treasure, tv, typewriter, tyre, ukulele, whale, woodbarrel, woodchair };
export const MODEL_NAMES = Object.keys(all);
export function modelCollision(name: string): ModelCollision {
  const m = all[name];
  if (!m) throw new Error(`unknown model "${name}". Known: ${MODEL_NAMES.join(', ')}`);
  return m;
}
