use std::io::{self, Read};
fn fingerprint(bytes: &[u8]) -> u64 {
    let mut bits=0;
    for row in bytes.chunks_exact(9) {
        for pair in row.windows(2) { bits=(bits<<1) | (pair[0]>pair[1]) as u64; }
    }
    bits
}
fn main() {
    let mut input=Vec::new();
    io::stdin().take(72001).read_to_end(&mut input).unwrap();
    if input.len()>72000 || input.len()%72!=0 {std::process::exit(2)}
    let keys:Vec<_>=input.chunks_exact(72).map(fingerprint).collect();
    let mut total=0;
    for (i,&key) in keys.iter().enumerate(){
        for (j,&other) in keys[..i].iter().enumerate(){
            if (key^other).count_ones()<=4 {
                println!("{} {}",j,i);
                total+=1;
                if total==50{return}
            }
        }
    }
}
