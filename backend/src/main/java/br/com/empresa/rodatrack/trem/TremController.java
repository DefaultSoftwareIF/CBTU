package br.com.empresa.rodatrack.trem;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController                     
@RequestMapping("/api/trens")        
public class TremController {

    private final TremRepository repository;

    public TremController(TremRepository repository) {   
        this.repository = repository;
    }

    @PostMapping                     
    public Trem criar(@RequestBody Trem trem) {          
        return repository.save(trem);
    }

    @GetMapping                      
    public List<Trem> listar() {
        return repository.findAll();
    }
}