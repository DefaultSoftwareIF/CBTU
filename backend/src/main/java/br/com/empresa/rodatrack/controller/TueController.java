package br.com.empresa.rodatrack.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


import br.com.empresa.rodatrack.tue.Tue;
import br.com.empresa.rodatrack.tue.TueRepository;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tues")
public class TueController {

    private final TueRepository repository;

    public TueController(TueRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    public ResponseEntity<Tue> criar(@Valid @RequestBody Tue tue) {
        Tue salvo = repository.save(tue);
        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }

    @GetMapping
    public ResponseEntity<List<Tue>> consultarTodosTues(){
        List<Tue> todosTues = repository.findAll();
        if(todosTues.isEmpty()){
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().body(todosTues);
            
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<Tue> consultarTue(@PathVariable String id){
        Optional<Tue> tue = repository.findById(id);
        if(tue.isEmpty()){
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().body(tue.get());
    }
}
