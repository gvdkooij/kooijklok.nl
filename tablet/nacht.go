package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"strings"
	"syscall"
	"time"
	_ "time/tzdata"
)

type Night struct {
	On    bool
	Start string
	End   string
}

const base = "/data/local/tmp/"

func get() (Night, error) {
	k, e := os.ReadFile(base + "nacht.key")
	var n Night
	if e != nil {
		return n, e
	}
	b, _ := json.Marshal(map[string]string{"key": strings.TrimSpace(string(k))})
	req, _ := http.NewRequest("POST", "https://kooijklok.nl/api.php?do=agent", bytes.NewReader(b))
	req.Header.Set("X-Klok", "1")
	req.Header.Set("Content-Type", "application/json")
	c := http.Client{Transport: &http.Transport{DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
		return (&net.Dialer{}).DialContext(ctx, "tcp", "217.154.148.169:443")
	}}, Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, e := c.Do(req)
	if e != nil {
		return n, e
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return n, fmt.Errorf("http %d", res.StatusCode)
	}
	e = json.NewDecoder(res.Body).Decode(&n)
	return n, e
}
func key(s string) { exec.Command("/system/bin/input", "keyevent", s).Run() }
func main() {
	if len(os.Args) > 1 {
		n, e := get()
		fmt.Println(n, e)
		return
	}
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGTERM, syscall.SIGINT)
	loc, _ := time.LoadLocation("Europe/Amsterdam")
	var n Night
	dark := false
	defer func() {
		if dark {
			key("WAKEUP")
		}
	}()
	for {
		if v, e := get(); e == nil {
			n = v
		}
		h := time.Now().In(loc).Format("15:04")
		off := n.On && ((n.Start < n.End && h >= n.Start && h < n.End) || (n.Start > n.End && (h >= n.Start || h < n.End)))
		if off != dark {
			if off {
				key("SLEEP")
			} else {
				key("WAKEUP")
			}
			dark = off
		}
		select {
		case <-stop:
			return
		case <-time.After(25 * time.Second):
		}
	}
}
