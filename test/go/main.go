// Go's own transparency log code and the witness code checks what unfakeable.js made, and makes things for it to check.
// node test/go.mjs runs this.
package main

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"

	fnote "github.com/transparency-dev/formats/note"
	"golang.org/x/mod/sumdb/note"
	"golang.org/x/mod/sumdb/tlog"
)

type hashes []tlog.Hash

func (h hashes) ReadHashes(ix []int64) ([]tlog.Hash, error) {
	out := make([]tlog.Hash, len(ix))
	for i, x := range ix {
		out[i] = h[x]
	}
	return out, nil
}
func must[T any](v T, err error) T {
	if err != nil {
		fmt.Fprintln(os.Stderr, "Go says no:", err)
		os.Exit(1)
	}
	return v
}
func un(s string) (h tlog.Hash) { copy(h[:], must(base64.StdEncoding.DecodeString(s))); return }
func all(s []string) (out []tlog.Hash) {
	for _, x := range s {
		out = append(out, un(x))
	}
	return
}

type in struct {
	Key, Watch, Seal, Secret string
	Marks                    []string
	Paths, Growths           [][]string
}

func main() {
	var d in
	must(0, json.NewDecoder(os.Stdin).Decode(&d))
	n := must(note.Open([]byte(d.Seal), note.VerifierList(must(note.NewVerifier(d.Key)), must(fnote.NewVerifierForCosignatureV1(d.Watch)))))
	if len(n.Sigs) != 2 {
		must(0, fmt.Errorf("%d signatures", len(n.Sigs)))
	}
	var store hashes
	for i, m := range d.Marks {
		raw := un(m)
		store = append(store, must(tlog.StoredHashes(int64(i), raw[:], store))...)
	}
	size := int64(len(d.Marks))
	root := must(tlog.TreeHash(size, store))
	for i, p := range d.Paths {
		raw := un(d.Marks[i])
		must(0, tlog.CheckRecord(all(p), size, root, int64(i), tlog.RecordHash(raw[:])))
	}
	for i, p := range d.Growths {
		must(0, tlog.CheckTree(all(p), size, root, int64(i+1), must(tlog.TreeHash(int64(i+1), store))))
	}
	// A seal made by Go with the same secret, and a brand new key.
	text := fmt.Sprintf("%s\n%d\n%s\n", must(note.NewSigner(d.Secret)).Name(), size, root)
	same := must(note.Sign(&note.Note{Text: text}, must(note.NewSigner(d.Secret))))
	sk, vk, err := note.GenerateKey(rand.Reader, "from-go")
	must(0, err)
	fresh := must(note.Sign(&note.Note{Text: fmt.Sprintf("from-go\n%d\n%s\n", size, root)}, must(note.NewSigner(sk))))
	json.NewEncoder(os.Stdout).Encode(map[string]string{"same": string(same), "fresh": string(fresh), "vk": vk, "sk": sk})
}
