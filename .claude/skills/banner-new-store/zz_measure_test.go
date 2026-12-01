package docparse

// Throwaway: copy into internal/docparse of a temp mtgban-website worktree,
// never commit it. Reads a BANner CSV the way mtgban's upload does and
// writes <csv>.out, one line per row: n, ok/alias/miss/err, the printing.
//
//   ZZ_DATASTORE=<allprintings5.json> ZZ_CSV=<abs path.csv> \
//     go test ./internal/docparse -run TestZZMeasure -count=1 -v

import (
	"encoding/csv"
	"fmt"
	"os"
	"testing"

	"github.com/mtgban/go-mtgban/matcher"
	_ "github.com/mtgban/go-mtgban/matcher/games"
)

func TestZZMeasure(t *testing.T) {
	ds, list := os.Getenv("ZZ_DATASTORE"), os.Getenv("ZZ_CSV")
	if ds == "" || list == "" {
		t.Skip("set ZZ_DATASTORE and ZZ_CSV")
	}
	f, err := os.Open(ds)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	b, err := matcher.Open(matcher.GameMagic, f)
	if err != nil {
		t.Fatal(err)
	}
	r, err := os.Open(list)
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	rows, err := csv.NewReader(r).ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	p := &Parser{Backend: b, Logf: t.Logf}
	idx, err := p.ParseHeader(rows[0])
	if err != nil {
		t.Fatal(err)
	}
	out, err := os.Create(list + ".out")
	if err != nil {
		t.Fatal(err)
	}
	defer out.Close()
	ok := 0
	for i, rec := range rows[1:] {
		e, err := p.ParseRow(idx, rec)
		switch {
		case err != nil:
			fmt.Fprintf(out, "%d\terr\t%v\n", i+1, err)
		case e.MismatchError != nil:
			fmt.Fprintf(out, "%d\tmiss\t%v\n", i+1, e.MismatchError)
		default:
			co, err := b.GetUUID(e.CardID)
			if err != nil {
				fmt.Fprintf(out, "%d\terr\t%v\n", i+1, err)
				continue
			}
			state := "ok"
			if e.MismatchAlias {
				state = "alias"
			}
			fmt.Fprintf(out, "%d\t%s\t%s\n", i+1, state, co)
			ok++
		}
	}
	t.Logf("%d of %d rows resolved; header %v", ok, len(rows)-1, idx)
}
