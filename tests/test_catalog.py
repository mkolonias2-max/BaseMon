import collections
import io
import unittest
from tools.catalog import parse_rows, pitching_totals, pitching_grades, fielding_grades

class CatalogTests(unittest.TestCase):
    def test_pitching_header_alias_and_missing_required_field(self):
        csv='playerID,yearID,G,GS,IPouts,H,HR,BB,SO,ER,SV,BFP,HBP\np,2000,1,1,18,4,0,1,7,0,0,24,0\n'
        rows=parse_rows('Pitching',io.StringIO(csv))
        q=pitching_totals(rows)[('p',2000)]
        self.assertEqual(q['IPOuts'],18)
        self.assertEqual(pitching_grades(q)[3],92)
        with self.assertRaisesRegex(ValueError,'IPOuts'):
            parse_rows('Pitching',io.StringIO(csv.replace('IPouts','wrong')))
    def test_pitching_stints_and_missing_bf(self):
        base=dict(playerID='p',yearID='1900',G='1',GS='0',IPOuts='3',H='1',HR='0',BB='0',SO='1',ER='0',SV='0',HBP='0')
        q=pitching_totals([dict(base,BFP='5'),dict(base,BFP='')])[('p',1900)]
        self.assertEqual(q['SORateD'],9)
        self.assertEqual(pitching_grades(q)[3],34)
        q=pitching_totals([dict(base,BFP='5'),dict(base,BFP='4',SO='')])[('p',1900)]
        self.assertEqual(q['SORateD'],5)
        self.assertEqual(q['SORateN'],1)
        with self.assertRaisesRegex(ValueError,'all zero'):
            pitching_totals([dict(base,IPOuts='0')])
    def test_defense_era_position_and_range(self):
        def row(p,y,pos,po,a,e,outs=''):
            return dict(playerID=p,yearID=str(y),lgID='NL',POS=pos,PO=str(po),A=str(a),E=str(e),InnOuts=str(outs))
        rows=[row('old_peer',1880,'SS',4500,4500,1000),row('old_average',1880,'SS',450,450,100),
              row('old_good',1880,'SS',490,490,20),
              row('new_peer',2000,'SS',4900,4900,200,60000),row('new_good',2000,'SS',600,600,0,6000),
              row('other_position',1880,'1B',9900,0,100),row('tiny',1880,'SS',1,0,0),
              row('no_data',1880,'SS',0,0,0)]
        scores=fielding_grades(rows)
        self.assertTrue(40<=scores[('old_average',1880)]<=55)
        self.assertGreater(scores[('old_good',1880)],scores[('old_average',1880)])
        self.assertGreaterEqual(scores[('new_good',2000)],95)
        self.assertTrue(45<=scores[('tiny',1880)]<=55)
        self.assertNotIn(('no_data',1880),scores)

if __name__=='__main__':unittest.main()
