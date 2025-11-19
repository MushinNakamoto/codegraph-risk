package pkg_a

import (
	"fmt"
	"fixtures/go-basic/pkg_b"
)

func CallB() {
	fmt.Println("Calling B")
	pkg_b.DoSomething()
}

