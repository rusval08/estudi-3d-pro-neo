import unittest
from connector import route, MAX_STL
class Routes(unittest.TestCase):
 def test_health(self): self.assertEqual(route('GET','/health'),('/health',0,'json'))
 def test_valid(self):
  self.assertEqual(route('POST','/slice?material=PLA_SOLID&support=1'),('/slice?material=PLA_SOLID&support=1',MAX_STL,'binary'))
  token='a'*64
  self.assertEqual(route('GET','/jobs/'+token+'/file')[2],'binary')
  self.assertEqual(route('POST','/uploads/'+token+'/0')[1],1024*1024)
 def test_invalid(self):
  for method,path in [('GET','https://elsewhere.test/health'),('POST','/slice?material=TPU&support=1'),('POST','/jobs?material=PLA&support=1&support=0'),('GET','/jobs/xyz'),('POST','/uploads/'+'a'*64+'/init?size=999999999&sha='+'b'*64+'&material=PLA&support=1'),('GET','/anything')]:
   with self.assertRaises(ValueError): route(method,path)
if __name__=='__main__': unittest.main()
