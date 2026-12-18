import unittest, json
from server import make_cube,check_stl,config,PRESETS,verify_gcode
class EngineTest(unittest.TestCase):
 def test_cube(self): self.assertEqual(check_stl(make_cube()),12)
 def test_invalid(self):
  with self.assertRaises(ValueError): check_stl(b"bad")
  with self.assertRaises(ValueError): config("/slice?material=TPU&support=1")
  with self.assertRaises(ValueError): verify_gcode(b"not gcode")
 def test_profile(self):
  p=json.loads((PRESETS/"printer.json").read_text())
  self.assertEqual(p["name"],"Creality K2 SE 0.4 nozzle")
  self.assertEqual(p["nozzle_diameter"],["0.4"])
  self.assertEqual(p["printable_height"],"245")
  process=json.loads((PRESETS/"process.json").read_text())
  self.assertEqual(process["layer_height"],"0.2")
  self.assertEqual(process["print_sequence"],"by layer")
 def test_config(self): self.assertEqual(config("/jobs?material=PETG_SOLID&support=1"),("/jobs","PETG_SOLID",True))
if __name__=="__main__":unittest.main()
